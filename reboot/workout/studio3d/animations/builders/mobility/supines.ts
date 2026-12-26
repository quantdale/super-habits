import { keyframes, positionBandBetween } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  ankleAt,
  body,
  foot,
  hand,
  handOn,
  legWorld,
  ramp,
  sides,
  v,
  type BodyOptions,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';
import { proneBody } from '@/reboot/workout/studio3d/animations/builders/mobility/kneels';
import {
  flatLeg,
  hookFeet,
  hugShin,
  legsOnBox,
  lie,
  onFront,
  raise,
  restArm,
  restArms,
} from '@/reboot/workout/studio3d/animations/builders/mobility/supine';
import {
  block,
  blocks,
  breaths,
  lerp,
  MAT,
  onLeg,
  palm,
  shapes,
  sign,
  type BreathRow,
  type Shape,
} from '@/reboot/workout/studio3d/animations/builders/mobility/shapes';

/** Resting, breathing and stretching flat on the back or stomach. */

const BACK = -Math.PI / 2 + 0.02;

/** Upper arms straight out, forearms toward the head, palms up. `slide` moves them overhead. */
export function cactus(p: RigPose, slide = 0, lift = 0) {
  for (const s of sides) {
    const m = sign(s);
    const { shoulder } = solveRig(p)[s];
    hand(
      p,
      s,
      [shoulder.x + m * (0.27 - 0.03 * slide), 0.052 + lift, shoulder.z - 0.24 - 0.09 * slide],
      {
        flat: [0, -1, 0],
        fingers: [0, 0, -1],
      },
    );
    p[`elbowPole${s}`] = v(m, -0.3, 0.4);
  }
}

/** Forehead on stacked hands, elbows wide. */
function pillow(p: RigPose, z: number, y = 0.036, x = 0.03) {
  for (const s of sides) {
    const m = sign(s);
    hand(p, s, [m * -x, s === 'L' ? y + 0.036 : y, z], {
      elbow: [1, 0.3, 0.1],
      flat: [0, 1, 0],
      fingers: [-m, 0, 0.15],
    });
  }
}

// ---------------------------------------------------------------------------
// Face down
// ---------------------------------------------------------------------------

const heelsOut = (p: RigPose, apart = 0.16) => {
  for (const s of sides)
    legWorld(p, s, [apart, -0.1, -1], [apart - 0.02, -0.03, -1], [-0.55, -0.12, -0.8]);
};
const front = (o: Partial<BodyOptions> = {}) => proneBody({ at: [0, 0.14, -0.05], ...o });

const FACE_DOWN: Record<string, Shape> = {
  // Head turned to one side, arms beside the body.
  flat_rest: ({ b }) => {
    const p = front({ neck: [0, 0, 1.05], curve: -0.004 - 0.008 * b });
    for (const s of sides) {
      const { shoulder } = solveRig(p)[s];
      hand(p, s, [shoulder.x + sign(s) * 0.12, 0.05, shoulder.z - 0.5], {
        elbow: [1, 0.2, 0],
        flat: [0, -1, 0],
        fingers: [sign(s) * 0.1, 0, -1],
      });
    }
    return p;
  },
  // Brow on the hands, legs straight, the hips settling down over the breath.
  settle: ({ b }) => {
    const p = front({ at: [0, 0.139 + 0.012 * b, -0.05], curve: -0.02 - 0.012 * b });
    pillow(p, 0.62);
    return p;
  },
  // Arms threaded in opposite directions under the collarbones.
  crossed_wings: ({ b }) => {
    const p = front({
      at: [0, 0.14, -0.1],
      lean: 1.42 - 0.02 * b,
      hips: { lean: 1.54 },
      curve: 0.012,
      neck: [0.25, 0, 0],
    });
    const z = p.ribcage.z + 0.1;
    palm(p, 'L', -0.31, z + 0.065, [-1, 0, 0.1], [0.2, -0.2, 1]);
    palm(p, 'R', 0.32, z - 0.03, [-1, 0, 0.1], [0.2, -0.2, 1], 0.056);
    return p;
  },
  // Both shins swing out, then in, from bent knees.
  hip_pendulum: ({ c }) => {
    const a = keyframes(c, [
      [0, 0],
      [0.14, 0],
      [0.36, 0.8],
      [0.46, 0.8],
      [0.72, -0.42],
      [0.82, -0.42],
    ]);
    const p = front();
    for (const s of sides)
      legWorld(p, s, [0.08, -0.1, -1], [Math.sin(a), Math.cos(a), 0], [0.05, 0.1, -1]);
    pillow(p, 0.62);
    return p;
  },
};

/** Face down on a bench with the shins hanging past the end. */
const BENCH_HANG: Record<string, Shape> = {
  prone_hang: ({ b, eq }) => {
    eq.flatBench.visible = true;
    const p = proneBody({ at: [0, 0.555, -0.24], curve: -0.008 * b, neck: [0, 0, 0.5] });
    for (const s of sides) {
      legWorld(p, s, [0.02, -0.05, -1], [0.02, -0.03 - 0.012 * b, -1], [0, -1, -0.2]);
      hand(p, s, [sign(s) * 0.17, 0.38, 0.5], { elbow: [1, -0.2, 0.2] });
    }
    return p;
  },
};

const PRONE_BREATH: Record<string, BreathRow> = {
  crocodile: {
    counts: [4, 0, 6, 1.4],
    offset: 0.14,
    cuts: [0.06, 0.14, 0.52],
    shape: ({ d }) => {
      const p = front({ at: [0, 0.14 + 0.01 * d, -0.05], curve: -0.006 - 0.028 * d });
      heelsOut(p);
      pillow(p, 0.62);
      return p;
    },
  },
  // Chest slightly raised on folded forearms, the back of the ribs filling.
  back_ribs: {
    counts: [4, 1, 5, 1],
    cuts: [0.02, 0.36, 0.46],
    shape: ({ d }) => {
      const p = front({
        lean: 1.42,
        hips: { lean: 1.52 },
        curve: 0.004 - 0.045 * d,
        neck: [0.16, 0, 0],
      });
      for (const s of sides) {
        const m = sign(s);
        hand(p, s, [m * -0.13, s === 'L' ? 0.09 : 0.052, 0.5], { elbow: [1, 0, 0.2] });
        p[`elbowPole${s}`] = v(m, -0.4, 0.2);
      }
      return p;
    },
  },
  bedtime: {
    counts: [4, 0, 8, 1],
    cuts: [0.03, 0.18, 0.32],
    shape: ({ d }) => {
      const p = front({
        at: [0, 0.14 + 0.01 * d, -0.05],
        curve: -0.006 - 0.028 * d,
        neck: [0.05, 0, 0.9],
      });
      heelsOut(p, 0.32);
      pillow(p, 0.6);
      return p;
    },
  },
};

// ---------------------------------------------------------------------------
// On the back: rest and breath
// ---------------------------------------------------------------------------

const boxed = (o: Partial<BodyOptions> = {}) => lie({ at: [0, 0.125, 0], ...o });

const RECLINED: Record<string, Shape> = {
  // Forearms press up, then the backs of the hands go flat and slide overhead.
  floor_angel: ({ c, d }) => {
    const p = lie();
    hookFeet(p);
    const up = 1 - ramp(c, 0.42, 0.56) + ramp(c, 0.92, 1);
    cactus(p, (d - 0.62) / 0.38, 0.05 * up);
    return p;
  },
  chin_tuck: ({ d, eq }) => {
    const p = lie({ neck: [lerp(-0.1, 0.32, d), 0, 0] });
    hookFeet(p);
    restArms(p, 0.35);
    towelRoll(eq, p);
    return p;
  },
  // Skull on a rolled towel, hands on the belly.
  towel_cradle: ({ b, eq }) => {
    const p = lie({ neck: [0.12 + 0.05 * b, 0, 0], curve: 0.012 * b });
    for (const s of sides) {
      flatLeg(p, s, 0.12, 0.4);
      onFront(p, s, [0.03, -0.26, 0.128 + 0.012 * b]);
    }
    towelRoll(eq, p);
    return p;
  },
  box_rest: ({ b, eq }) => {
    const p = boxed({ curve: -0.006 + 0.014 * b });
    legsOnBox(p, eq, 0.12);
    restArms(p, 0.95);
    return p;
  },
  box_cactus: ({ b, eq }) => {
    const p = boxed({ curve: 0.004 + 0.014 * b });
    legsOnBox(p, eq, 0.12);
    cactus(p, 0.1 * b);
    return p;
  },
  // Soles together, a block under each thigh, one hand on the belly and one on the heart.
  bound_angle_blocks: ({ b, eq }) => {
    const p = lie({ curve: 0.004 + 0.014 * b });
    for (const s of sides) {
      const m = sign(s);
      ankleAt(p, s, v(m * 0.066, 0.075, p.pelvis.z + 0.43), [m, 0.62, 0], [m * 0.15, 0.1, 1]);
    }
    const { hip, knee } = solveRig(p).L;
    const under = hip.clone().lerp(knee, 0.72);
    blocks(eq, under.x + 0.02, MAT, under.z, false, 0);
    onFront(p, 'L', [-0.02, -0.27, 0.13 + 0.014 * b]);
    onFront(p, 'R', [-0.03, -0.07, 0.148 + 0.008 * b]);
    return p;
  },
  // Reclined between folded shins, arms overhead.
  reclined_hero: ({ b }) => {
    const p = body({
      at: [0, 0.135, 0.05],
      lean: BACK + 0.05,
      hips: { lean: BACK + 0.12 },
      curve: 0.02 + 0.01 * b,
      neck: [0.05, 0, 0],
    });
    for (const s of sides) {
      const m = sign(s);
      legWorld(p, s, [0.18, -0.09, 1], [0.12, -0.02, -1], [0.1, -0.1, -1]);
      const { shoulder } = solveRig(p)[s];
      hand(p, s, [m * 0.1, 0.05, shoulder.z - 0.42], {
        elbow: [1, 0, 0],
        flat: [0, -1, 0],
        fingers: [-m * 0.3, 0, -1],
      });
    }
    return p;
  },
  // Hips on a flat block, legs floating straight up.
  waterfall: ({ b, eq }) => {
    const p = body({
      at: [0, MAT + 0.14 + 0.098, 0.12],
      lean: -Math.PI / 2 - 0.27,
      hips: { lean: -Math.PI / 2 - 0.1 },
      neck: [0.3, 0, 0],
      curve: 0.006 * b,
    });
    block(eq, [0, MAT, 0.13]);
    for (const s of sides) legWorld(p, s, [0.03, 1, 0.06], [0.03, 1, -0.03], [0.05, 0.35, -0.9]);
    restArms(p, 0.95);
    return p;
  },
};

/** A small rolled towel under the back of the skull. */
function towelRoll(eq: EquipmentSet, p: RigPose) {
  const towel = eq.use('towel');
  towel.scrunch(1);
  towel.root.position.set(0, MAT, p.head.z - 0.13);
}

const SUPINE_BREATH: Record<string, BreathRow> = {
  // Belly, then ribs, then collarbones; empties the other way.
  three_part: {
    counts: [6, 0, 6, 1],
    cuts: [0.16, 0.31, 0.47],
    shape: ({ d, c }) => {
      const belly = ramp(c, 0, 0.2) - ramp(c, 0.72, 0.94);
      const top = ramp(c, 0.26, 0.46) - ramp(c, 0.5, 0.7);
      const p = lie({ curve: 0.004 + 0.022 * d });
      for (const s of sides) flatLeg(p, s, 0.12, 0.4);
      onFront(p, 'L', [-0.02, -0.28, 0.12 + 0.03 * belly]);
      handOn(p, 'R', 'chest', [-0.02, 0, 0.14 + 0.018 * top], {
        elbow: [0.3, -1, 0],
        flat: [0, 1, 0],
        fingers: [1, 0, 0.15],
      });
      p.shoulderLiftL = p.shoulderLiftR = 0.012 * top;
      return p;
    },
  },
  umbrella: {
    counts: [4, 1, 5, 1],
    cuts: [0.02, 0.38, 0.48],
    shape: ({ d }) => {
      const p = lie({ curve: 0.004 + 0.02 * d });
      hookFeet(p);
      for (const s of sides) onFront(p, s, [0.09 + 0.016 * d, -0.2, 0.112 + 0.02 * d]);
      return p;
    },
  },
  // Legs on the box, one arm long overhead, the other hand on the lower ribs.
  box_lengthen: {
    counts: [4, 0, 7, 1],
    cuts: [0.02, 0.06, 0.36],
    shape: ({ d, eq }) => {
      const p = boxed({ curve: 0.002 + 0.02 * d });
      legsOnBox(p, eq);
      const { shoulder } = solveRig(p).L;
      p.shoulderLiftL = 0.02 + 0.02 * d;
      hand(p, 'L', [shoulder.x + 0.05, 0.06, shoulder.z - 0.53], {
        elbow: [1, 0, 0],
        flat: [0, -1, 0],
        fingers: [0, 0, -1],
      });
      onFront(p, 'R', [0.1 + 0.012 * d, -0.2, 0.105 + 0.02 * d]);
      return p;
    },
  },
};

// ---------------------------------------------------------------------------
// Figure four, straight leg and knee to chest
// ---------------------------------------------------------------------------

/** Left ankle across the right thigh; the hands hold the thigh or the shin. */
function crossFour(d: number, grip: 'thigh' | 'shin'): RigPose {
  const p = lie(grip === 'shin' ? { hips: { lean: BACK - 0.12 } } : {});
  legWorld(p, 'R', [0.02, lerp(0.92, 0.72, d), lerp(-0.3, -0.72, d)], [0, 0.1, 1], [0.05, 1, 0.1]);
  const { hip, knee } = solveRig(p).R;
  const along = knee.clone().sub(hip).normalize();
  const ahead = v(0, 0, -1).addScaledVector(along, along.z).normalize();
  const on = (up: number, out: number, x: number) =>
    hip
      .clone()
      .addScaledVector(along, up)
      .addScaledVector(ahead, out)
      .add(v(x, 0, 0));
  ankleAt(p, 'L', on(0.31, 0.115, -0.03), [1, 0.25, 0.1], [-0.25, 0.85, -0.45]);
  for (const s of sides) {
    if (grip === 'shin') hugShin(p, s, 'R', s === 'L' ? 0.1 : 0.17, 0.066);
    else hand(p, s, on(0.24, -0.085, s === 'L' ? 0.035 : -0.035), { elbow: [1, -0.3, -0.3] });
  }
  return p;
}

/** Runs a band from the hands over the ball of the raised left foot. */
function strap(p: RigPose, eq: EquipmentSet, hold: readonly Side[]) {
  const { sole, hip } = solveRig(p).L;
  const toe = p.footForwardL!;
  const line = sole.clone().sub(hip).normalize();
  const edge = v().crossVectors(toe, line).normalize().multiplyScalar(0.05);
  const arch = sole.clone().addScaledVector(toe, 0.03).addScaledVector(line, 0.012);
  const ends = hold.length === 2 ? hold : [hold[0], hold[0]];
  positionBandBetween(eq.use('resistanceBand'), [
    p[`hand${ends[0]}`].clone(),
    arch.clone().add(edge),
    arch.clone().sub(edge),
    p[`hand${ends[1]}`].clone(),
  ]);
}
const gripStrap = (p: RigPose, s: Side, y = 0.42, z = 0.24) =>
  hand(p, s, [s === 'L' ? 0.16 : -0.1, y, p.ribcage.z + z], { elbow: [0.8, -0.5, -0.6] });
const pressThigh = (p: RigPose) => {
  hand(p, 'R', onLeg(p, 'R', 'thigh', 0.36, [0, 0.085, 0]), {
    elbow: [1, 0, -0.3],
    flat: [0, 1, 0],
    fingers: [0, 0, 1],
  });
};

const STRAP: Record<string, Shape> = {
  // One hand on the strap, the other pressing the resting thigh down.
  one_hand: ({ b, eq }) => {
    const p = lie();
    flatLeg(p, 'R');
    raise(p, 'L', 1.36 + 0.03 * b);
    hand(p, 'L', [0.15, 0.46, p.ribcage.z + 0.24], { elbow: [0.8, -0.5, -0.6] });
    pressThigh(p);
    strap(p, eq, ['L']);
    return p;
  },
  // Both hands low on the strap, upper arms resting on the mat, leg vertical.
  vertical: ({ b, eq }) => {
    const p = lie();
    flatLeg(p, 'R', 0.05, 0.02);
    raise(p, 'L', 1.52 + 0.02 * b);
    for (const s of sides) {
      const { shoulder } = solveRig(p)[s];
      hand(p, s, [sign(s) * 0.17, 0.31, shoulder.z + 0.22], {});
      p[`elbowPole${s}`] = v(sign(s) * 0.3, -1, 0.1);
    }
    strap(p, eq, ['L', 'R']);
    return p;
  },
  press_pull: ({ d, eq }) => {
    const p = lie();
    flatLeg(p, 'R');
    raise(p, 'L', lerp(0.7, 1.5, d));
    for (const s of sides) gripStrap(p, s);
    strap(p, eq, ['L', 'R']);
    return p;
  },
  // Light push, then the leg lifts itself and the strap goes slack in one hand.
  active_lift: ({ d, eq }) => {
    const p = lie();
    flatLeg(p, 'R', 0.05, 0.02);
    raise(p, 'L', lerp(0.35, 1.5, d), 0, 0.25);
    hand(p, 'L', [0.22, 0.2, p.ribcage.z + 0.3], { elbow: [1, -0.4, -0.4] });
    restArm(p, 'R', 0.35, false);
    strap(p, eq, ['L']);
    return p;
  },
  // Strap in the opposite hand, a small cross past the middle, thumb pushing the hip down.
  across: ({ b, eq }) => {
    const p = lie({ hips: { lean: BACK, twist: -0.1 } });
    flatLeg(p, 'R', 0.08);
    raise(p, 'L', 1.38, 0.5 + 0.02 * b);
    hand(p, 'R', [-0.3, 0.38, p.ribcage.z + 0.2], { elbow: [1, -0.4, -0.5] });
    handOn(p, 'L', 'hips', [0.12, 0.02, 0.12], { elbow: [1, 0, -0.3] });
    strap(p, eq, ['R']);
    return p;
  },
};

const TOE_HOLD: Record<string, Shape> = {
  // Head and shoulders curled up toward the shin.
  nose_to_knee: ({ b }) => {
    const p = body({
      at: [0, 0.125, 0.12],
      lean: BACK + 0.62 + 0.02 * b,
      hips: { lean: BACK },
      curve: -0.04,
      neck: [0.45, 0, 0],
    });
    flatLeg(p, 'R', 0.05, 0.02);
    raise(p, 'L', 1.72);
    hand(p, 'L', onLeg(p, 'L', 'shin', 0.84, [0.03, 0, -0.045]), { elbow: [0.9, -0.4, 0] });
    pressThigh(p);
    return p;
  },
  // Opposite hand on the outer foot, the other arm out in a T.
  cross_sweep: ({ b }) => {
    const p = lie({ hips: { lean: BACK, twist: -0.35 }, neck: [0.05, 0, 0.5] });
    flatLeg(p, 'R', 0.08);
    raise(p, 'L', 1.72, 0.7 + 0.02 * b);
    hand(p, 'R', onLeg(p, 'L', 'shin', 0.52, [0, 0.03, -0.055]), { elbow: [0.8, -0.3, -0.2] });
    restArm(p, 'L', Math.PI / 2 - 0.05, true);
    return p;
  },
};

const FOUR: Record<string, Shape> = {
  heavy_hands: ({ b }) => crossFour(0.5 + 0.03 * b, 'thigh'),
  hug_shin: ({ b }) => crossFour(0.95 + 0.04 * b, 'shin'),
  // The right foot stays on the mat while the left knee is guided away.
  foot_down: ({ d }) => {
    const p = lie();
    hookFeet(p, 0.1, 0.42);
    const thigh = onLeg(p, 'R', 'thigh', 0.78, [0.03, 0.09, 0.05]);
    ankleAt(p, 'L', thigh, [1, lerp(1.1, 0.25, d), lerp(-0.2, 0.25, d)], [-0.3, 0.7, 0.2]);
    hand(p, 'L', onLeg(p, 'L', 'thigh', 0.64, [0, 0.075, -0.03]), {
      elbow: [1, 0.1, -0.3],
      flat: [0, 1, -0.4],
      fingers: [0.4, 0.3, 1],
    });
    restArm(p, 'R', 0.5, false);
    return p;
  },
};

const HUG: Record<string, Shape> = {
  // One shin stacked over its knee, the free hand on the opposite hip.
  half_happy_baby: ({ b }) => {
    const p = lie();
    flatLeg(p, 'R', 0.08);
    legWorld(p, 'L', [0.6 + 0.02 * b, 0.16, -0.78], [0.05, 1, 0.05], [0.1, 0.05, -1]);
    const { ankle } = solveRig(p).L;
    hand(p, 'L', ankle.clone().add(v(0.055, 0.01, -0.03)), { elbow: [1, -0.2, -0.2] });
    onFront(p, 'R', [0.09, -0.38, 0.115]);
    return p;
  },
  one_knee_press: ({ d }) => {
    const p = lie();
    flatLeg(p, 'R', 0.05, 0.02);
    legWorld(p, 'L', [0.08, lerp(1.0, 0.5, d), lerp(-0.25, -0.86, d)], [0, -0.2, 1], [0, 1, 0.3]);
    hugShin(p, 'L', 'L', 0.05);
    hugShin(p, 'R', 'L', 0.1);
    return p;
  },
  // One hand holds a knee back, the other pushes down on the opposite thigh.
  push_pull: ({ b }) => {
    const p = lie();
    legWorld(p, 'L', [0.06, 0.8, -0.6], [0, -0.1, 1], [0, 1, 0.3]);
    legWorld(p, 'R', [0.02, 0.98 - 0.02 * b, 0.12], [0, -0.05, 1], [0, 1, 0.2]);
    hugShin(p, 'L', 'L', 0.05);
    hand(p, 'R', onLeg(p, 'R', 'thigh', 0.86, [0, 0, -0.09]), {
      elbow: [0.6, -0.6, -0.4],
      flat: [0, 0, -1],
      fingers: [0, 1, 0],
    });
    return p;
  },
  // Palms on the kneecaps: straight arms float the knees away, bent arms draw them in.
  knee_float: ({ d }) => {
    const p = lie({ hips: { lean: lerp(BACK, BACK - 0.24, d) }, curve: lerp(0.01, -0.012, d) });
    for (const s of sides) {
      legWorld(p, s, [0.06, lerp(0.98, 0.62, d), lerp(0.06, -0.78, d)], [0, 0, 1], [0.05, 1, 0.1]);
      hand(p, s, onLeg(p, s, 'thigh', 1, [0, lerp(0.032, 0.044, d), lerp(-0.04, -0.015, d)]), {
        elbow: [0.9, -0.4, -0.3],
        flat: [0, 1, -0.5],
        fingers: [0, 0.5, 1],
      });
    }
    return p;
  },
  // Both thighs in, hands behind them.
  behind_thighs: ({ b }) => {
    const p = lie({ hips: { lean: BACK - 0.3 }, curve: -0.015 });
    for (const s of sides) {
      legWorld(p, s, [0.04, 0.55, -0.8 - 0.03 * b], [0, -0.15, 1], [0.05, 1, 0.1]);
      const at = onLeg(p, s, 'thigh', 0.74, [sign(s) * 0.02, 0.055, 0.07]);
      hand(p, s, at, { elbow: [1, -0.4, 0] });
    }
    return p;
  },
};

/** Knees bent and touching, tipped `tip` to the left; the soles roll with them. */
function kneesTipped(tip: number, turn: number, arms: number, palmUp: boolean): RigPose {
  const p = lie({ hips: { lean: BACK, twist: -0.42 * tip }, neck: [0.06, 0, turn] });
  for (const s of sides) {
    const m = sign(s);
    foot(
      p,
      s,
      [m * 0.055, MAT + 0.004 + 0.02 * Math.abs(tip), p.pelvis.z + 0.42],
      [0, 0, 1],
      [-m * 0.12 - tip * 1.25, 1, 0.1],
    );
  }
  restArms(p, arms, palmUp);
  return p;
}
const TWISTS: Record<string, Shape> = {
  knee_rocks: ({ d }) => kneesTipped(-0.62 * d, 0, 1.2, false),
  head_opposite: ({ d }) => kneesTipped(0.95 * d, 0.85 * d, 1.45, true),
  // Both arms like wings, one bent knee heavy on the floor across the body.
  wings: ({ b }) => {
    const p = lie({
      at: [0.06, 0.18, 0.12],
      lean: BACK - 0.06,
      hips: { lean: BACK, side: 0, twist: -1.2 },
      twist: -0.08,
      neck: [0.1, 0, 0.45],
    });
    const down = (MAT + 0.075 - solveRig(p).R.hip.y) / 0.83;
    legWorld(p, 'R', [0.1, down, 1], [0.1, down, 1], [0.35, 0.85, 0.1]);
    const thigh = v(-0.36, 0.095 - 0.004 * b, 0.0).sub(solveRig(p).L.hip);
    legWorld(p, 'L', [thigh.x, thigh.y, thigh.z], [-0.25, -0.01, 1], [-0.9, 0, 0.4]);
    cactus(p, 0);
    return p;
  },
};

export const SUPINES = {
  face_down_shape: shapes(FACE_DOWN),
  bench_hang: shapes(BENCH_HANG, false),
  face_down_breath: breaths(PRONE_BREATH),
  reclined_shape: shapes(RECLINED),
  reclined_breath: breaths(SUPINE_BREATH),
  figure_four_shape: shapes(FOUR),
  strap_leg: shapes(STRAP),
  toe_hold: shapes(TOE_HOLD),
  knee_hug: shapes(HUG),
  reclined_twist: shapes(TWISTS),
};
