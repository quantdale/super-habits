import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { keyframes, positionBandBetween } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  alternate,
  ankleAt,
  body,
  breath,
  cadence,
  foot,
  hand,
  handOn,
  legWorld,
  lerp,
  mat,
  MAT,
  out,
  quarter,
  ramp,
  sides,
  v,
  wallFace,
  type BodyOptions,
  type Motion,
  type Phase,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';

/** Everything done lying on the back: head toward -Z, chest up. */

const BACK = -Math.PI / 2 + 0.02;

export function lie(o: Partial<BodyOptions> = {}): RigPose {
  return body({ at: [0, 0.125, 0.12], lean: BACK, neck: [0.08, 0, 0], ...o });
}

/** One leg flat on the mat; `apart` is its angle from the middle, `roll` lets the foot fall out. */
export function flatLeg(p: RigPose, s: Side, apart = 0.05, roll = 0.15) {
  const line: Vec3 = [Math.sin(apart), -0.05, Math.cos(apart)];
  legWorld(p, s, line, line, [roll, 1 - roll * 0.4, 0.12]);
}

/** Knees bent with the soles on the mat. */
export function hookFeet(p: RigPose, half = 0.12, ahead = 0.44, inward = 0) {
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    foot(p, s, [m * half, MAT + 0.002, p.pelvis.z + ahead], [m * 0.1, 0, 1], [-m * inward, 1, 0.1]);
  }
}

/** An arm resting on the mat, `wide` radians out from the side of the body. */
export function restArm(p: RigPose, s: Side, wide: number, palmUp = true) {
  const m = s === 'L' ? 1 : -1;
  const { shoulder } = solveRig(p)[s];
  const at = v(m * Math.sin(wide), 0, Math.cos(wide))
    .multiplyScalar(0.5)
    .add(shoulder);
  hand(p, s, at.setY(palmUp ? 0.052 : 0.036), {
    elbow: [1, 0, -0.35],
    flat: [0, palmUp ? -1 : 1, 0],
    fingers: [m * Math.sin(wide), 0, Math.cos(wide)],
  });
}
export const restArms = (p: RigPose, wide: number, palmUp = true) => {
  for (const s of sides) restArm(p, s, wide, palmUp);
};

/** A hand resting on the front of the trunk, in the chest frame. */
export const onFront = (p: RigPose, s: Side, at: Vec3) =>
  handOn(p, s, 'chest', at, {
    elbow: [1, -0.2, -0.25],
    flat: [0, 1, 0],
    fingers: [s === 'L' ? -1 : 1, 0, 0.15],
  });

/** Contract-relax: ease back to the first range, hold there, then move into the new range. */
const deepen = (c: number) => 1 - ramp(c, 0, 0.12) + ramp(c, 0.64, 0.86);
const deepenPhase = (c: number): Phase => (c < 0.13 ? 0 : c < 0.44 ? 1 : c < 0.64 ? 2 : 3);

// ---------------------------------------------------------------------------
// Rest and breathing
// ---------------------------------------------------------------------------

export const legsOnBox = (p: RigPose, eq: EquipmentSet, half = 0.1) => {
  const { x, y, z } = p.pelvis;
  eq.use('plyoBox').root.position.set(x, 0, z + 0.36);
  for (const s of sides) {
    legWorld(
      p,
      s,
      [(half - 0.098) / 0.42, 0.575 - y, 0.03],
      [(half - 0.1) * 0.8, -0.015, 1],
      [half - 0.1, 1, 0.12],
    );
  }
};

const boxBreathing: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq, 0, -0.35);
  const lying = (full: number) => lie({ at: [0, 0.125, 0], curve: 0.004 + 0.02 * full });
  switch (o.variant) {
    case 'sigh': {
      // A full breath in, a short second sip on top, then one long breath out.
      const full = 0.72 * ramp(c, 0, 0.2) + 0.28 * ramp(c, 0.23, 0.32) - ramp(c, 0.35, 0.9);
      const p = lying(1.25 * full);
      legsOnBox(p, eq);
      onFront(p, 'L', [-0.03, -0.09, 0.145 + 0.01 * full]);
      onFront(p, 'R', [-0.02, -0.27, 0.125 + 0.026 * full]);
      const phase: Phase = c < 0.22 ? 0 : c < 0.34 ? 1 : c < 0.9 ? 2 : 3;
      return out(ctx, p, phase, 0.25 + 0.3 * full);
    }
    case 'decompress': {
      const full = breath(c);
      const p = lying(0.8 * full);
      legsOnBox(p, eq, 0.17);
      restArms(p, 0.42);
      return out(ctx, p, quarter(c), 0.2 + 0.1 * full);
    }
    case 'evening': {
      const { full, beat } = cadence(c, [3, 1, 6, 2]);
      const p = lying(full);
      legsOnBox(p, eq);
      // Arms loose on the floor above the shoulders.
      for (const s of sides) {
        const m = s === 'L' ? 1 : -1;
        hand(p, s, [m * 0.38, 0.052, p.ribcage.z - 0.26], {
          flat: [0, -1, 0],
          fingers: [m * -0.3, 0, -1],
        });
        p[`elbowPole${s}`] = v(m, 0, 0.35);
      }
      return out(ctx, p, c < 0.05 ? 0 : beat < 2 ? 1 : beat, 0.2 + 0.2 * full);
    }
    default: {
      const { full, beat } = cadence(c, [4, 0, 6, 2]);
      const p = lying(1.2 * full);
      legsOnBox(p, eq);
      // Hands around the lower ribs to feel them widen.
      for (const s of sides) onFront(p, s, [0.085 + 0.012 * full, -0.2, 0.115 + 0.022 * full]);
      return out(ctx, p, c < 0.05 ? 0 : beat === 0 ? 1 : beat, 0.25 + 0.3 * full);
    }
  }
};

const floorRest: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const b = breath(c);
  switch (o.variant) {
    case 'tense_release': {
      // Fists, shoulders, legs and feet tighten together, then drop.
      const t = ramp(c, 0.02, 0.12) - ramp(c, 0.33, 0.39);
      const p = lie({ curve: 0.012 * t });
      for (const s of sides) {
        flatLeg(p, s, lerp(0.16, 0.05, t), lerp(0.55, 0.05, t));
        const m = s === 'L' ? 1 : -1;
        if (t > 0.05) {
          const { shoulder } = solveRig(p)[s];
          const z = shoulder.z + lerp(0.49, 0.45, t);
          hand(p, s, [shoulder.x + m * 0.11, lerp(0.055, 0.13, t), z], { elbow: [1, 0, -0.35] });
        } else restArm(p, s, 0.22);
        p[`shoulderLift${s}`] = 0.05 * t;
      }
      const phase: Phase = c < 0.33 ? 0 : c < 0.42 ? 1 : c < 0.86 ? 2 : 3;
      return out(ctx, p, phase, 0.15 + 0.75 * t);
    }
    case 'constructive': {
      const p = lie({ curve: 0.004 + 0.012 * b });
      hookFeet(p, 0.25, 0.46, 0.75);
      for (const s of sides) onFront(p, s, [0.05, -0.29, 0.13 + 0.013 * b]);
      return out(ctx, p, quarter(c), 0.2 + 0.1 * b);
    }
    case 'legs_up_wall': {
      const p = lie({ at: [0, 0.125, 0.3], curve: 0.004 + 0.012 * b });
      for (const s of sides) legWorld(p, s, [0.05, 1, 0.09], [0.05, 1, 0.09], [0.12, 0.3, -1]);
      restArms(p, 0.85);
      wallFace(eq, 'front', 0.47);
      return out(ctx, p, quarter(c), 0.2 + 0.1 * b);
    }
    default: {
      const p = lie({ curve: 0.004 + 0.012 * b });
      for (const s of sides) flatLeg(p, s, 0.24, 0.62);
      restArms(p, 0.5);
      return out(ctx, p, quarter(c), 0.15 + 0.08 * b);
    }
  }
};

// ---------------------------------------------------------------------------
// Straight-leg work, with or without a band
// ---------------------------------------------------------------------------

/** Lifts a straight leg `up` radians from the mat and `across` radians past the middle. */
export function raise(p: RigPose, s: Side, up: number, across = 0, toes = 0.12) {
  const flat = Math.cos(up);
  const line: Vec3 = [-Math.sin(across), Math.sin(up) * Math.cos(across), flat];
  legWorld(p, s, line, line, [across > 0 ? -0.3 : 0.1, toes + 0.5 * flat, -Math.sin(up)]);
}

const bandedLeg: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const b = breath(c);
  const p = lie({ hips: { lean: BACK, twist: o.variant === 'across' ? -0.18 : 0 } });
  flatLeg(p, 'R', 0.06);
  let phase = quarter(c);
  let work = 0.5 + 0.1 * b;
  if (o.variant === 'across') raise(p, 'L', 1.42, 0.38 + 0.02 * b);
  else if (o.variant === 'open') {
    const line: Vec3 = [0.86, 0.5 - 0.02 * b, 0.26];
    legWorld(p, 'L', line, line, [0.1, 0.75, -0.65]);
  } else if (o.variant === 'push_deepen') {
    // Push against the band without moving, let go, then draw the leg further.
    raise(p, 'L', lerp(1.12, 1.42, deepen(c)));
    phase = deepenPhase(c);
    work = phase === 1 ? 0.95 : 0.35;
  } else raise(p, 'L', 1.4 + 0.03 * b);

  const { sole, hip } = solveRig(p).L;
  const toe = p.footForwardL!;
  const line = sole.clone().sub(hip).normalize();
  const edge = v().crossVectors(toe, line).normalize().multiplyScalar(0.05);
  const arch = sole.clone().addScaledVector(toe, 0.02).addScaledVector(line, 0.012);
  const over = [arch.clone().add(edge), arch.clone().sub(edge)];
  const band = eq.use('resistanceBand');
  if (o.variant === 'across' || o.variant === 'open') {
    const s: Side = o.variant === 'across' ? 'R' : 'L';
    hand(p, s, [s === 'L' ? 0.4 : -0.24, 0.36, p.ribcage.z + 0.2], { elbow: [1, -0.4, -0.5] });
    if (s === 'R') restArm(p, 'L', 1.25, false);
    else {
      handOn(p, 'R', 'hips', [0.1, 0.03, 0.13], {
        elbow: [1, 0, -0.3],
        flat: [0, 1, 0],
        fingers: [0.3, 0, 1],
      });
    }
    const grip = p[`hand${s}`];
    positionBandBetween(band, [grip.clone(), ...over, grip.clone()]);
  } else {
    for (const s of sides) {
      hand(p, s, [s === 'L' ? 0.16 : -0.1, 0.42, p.ribcage.z + 0.24], { elbow: [0.8, -0.5, -0.6] });
    }
    positionBandBetween(band, [p.handL.clone(), ...over, p.handR.clone()]);
  }
  return out(ctx, p, phase, work);
};

const legRaisePulses: Motion = (ctx) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const up = keyframes(c, [
    [0, 0],
    [0.08, 0],
    [0.36, 1],
    [0.44, 0.86],
    [0.52, 1],
    [0.6, 0.86],
    [0.68, 1],
    [0.96, 0],
  ]);
  const p = lie();
  flatLeg(p, 'R', 0.05, 0.05);
  raise(p, 'L', lerp(-0.05, 1.42, up), 0, lerp(1, 0.2, up));
  restArms(p, 0.25, false);
  const phase: Phase = c < 0.08 ? 0 : c < 0.36 ? 1 : c < 0.68 ? 2 : 3;
  return out(ctx, p, phase, 0.25 + 0.65 * up);
};

const ironCross: Motion = (ctx) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  let phase: Phase = 0;
  const pose = alternate(c, (u) => {
    phase = u < 0.08 ? 0 : u < 0.32 ? 1 : u < 0.62 ? 2 : 3;
    const lift = ramp(u, 0.04, 0.3) - ramp(u, 0.76, 0.98);
    const sweep = ramp(u, 0.24, 0.52) - ramp(u, 0.6, 0.86);
    const p = lie({
      at: [0.05 * sweep, 0.125 + 0.05 * sweep, 0.12],
      hips: { lean: BACK, twist: -1.05 * sweep },
    });
    restArms(p, Math.PI / 2 - 0.05, false);
    const down = (MAT + 0.06 - solveRig(p).R.hip.y) / 0.83;
    legWorld(p, 'R', [0.05, down, 1], [0.05, down, 1], [0.1, 1, 0.1]);
    // Up in front, then over the top of an arc toward the opposite hand.
    const a = lerp(-0.05, Math.PI / 2, lift);
    const roll = sweep * 1.62;
    const line: Vec3 = [
      0.04 * (1 - sweep) - Math.sin(roll) * lift,
      Math.sin(a) * Math.cos(roll) + 0.02 * sweep,
      Math.cos(a) - 0.3 * sweep,
    ];
    legWorld(p, 'L', line, line, [-0.2 * sweep, lerp(1, 0.15, lift), lerp(0.1, -1, lift)]);
    return p;
  });
  return out(ctx, pose, phase, 0.55);
};

// ---------------------------------------------------------------------------
// Knees and hips toward the chest
// ---------------------------------------------------------------------------

/** Lays a hand over the front of its own shin, or the left shin for both hands. */
export function hugShin(p: RigPose, s: Side, shinOf: Side, down: number, lift = 0.044) {
  const { knee, ankle } = solveRig(p)[shinOf];
  const shin = ankle.clone().sub(knee).normalize();
  const front = v(0, 1, 0).addScaledVector(shin, -shin.y).normalize();
  const m = s === 'L' ? 1 : -1;
  hand(
    p,
    s,
    knee
      .clone()
      .addScaledVector(shin, down)
      .addScaledVector(front, lift)
      .add(v(m * 0.024, 0, 0)),
    {
      elbow: [0.9, -0.5, 0],
      flat: [0, 1, 0],
      fingers: [-m, 0, 0.1],
    },
  );
}

const kneesIn: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const b = breath(c);
  switch (o.variant) {
    case 'one': {
      const p = lie();
      flatLeg(p, 'R', 0.05);
      legWorld(p, 'L', [0.08, 0.62, -0.78 - 0.03 * b], [0, -0.25, 1], [0, 1, 0.3]);
      hugShin(p, 'L', 'L', 0.05);
      hugShin(p, 'R', 'L', 0.1);
      return out(ctx, p, quarter(c), 0.5 + 0.1 * b);
    }
    case 'both': {
      const p = lie({ hips: { lean: BACK - 0.28 }, curve: -0.008 });
      for (const s of sides) {
        legWorld(p, s, [0.12, 0.55, -0.83 - 0.03 * b], [-0.02, 0.02, 1], [0.05, 1, 0.1]);
        hugShin(p, s, s, 0.07);
      }
      return out(ctx, p, quarter(c), 0.4 + 0.1 * b);
    }
    case 'happy_baby': {
      const p = lie({ hips: { lean: BACK - 0.15 } });
      for (const s of sides) {
        const m = s === 'L' ? 1 : -1;
        legWorld(p, s, [0.62 + 0.02 * b, 0.2, -0.76], [0.12, 1, 0.08], [0.1, 0.05, -1]);
        const { ankle } = solveRig(p)[s];
        hand(p, s, ankle.clone().add(v(m * 0.055, 0.01, -0.03)), { elbow: [1, -0.2, -0.2] });
      }
      return out(ctx, p, quarter(c), 0.5 + 0.1 * b);
    }
    case 'squeeze_widen': {
      const wide = deepen(c);
      const p = lie({ hips: { lean: BACK - 0.1 } });
      for (const s of sides) {
        const thigh: Vec3 = [lerp(0.62, 0.98, wide), 0.62 - 0.3 * wide, -0.35];
        legWorld(p, s, thigh, [-0.5, 0.62, 0.62], [0.3, 0.5, -0.8]);
        hand(p, s, [s === 'L' ? 0.33 : -0.33, 0.36, p.ribcage.z + 0.3], { elbow: [1, -0.3, -0.4] });
      }
      const { L, R } = solveRig(p);
      const band = [p.handL, L.sole, R.sole, p.handR].map((x) => x.clone());
      positionBandBetween(eq.use('resistanceBand'), band);
      const phase = deepenPhase(c);
      return out(ctx, p, phase, phase === 1 ? 0.95 : 0.4);
    }
    default: {
      // Figure four: left ankle across the right thigh, hands behind the right thigh.
      const d = deepen(c);
      const p = lie();
      const thigh: Vec3 = [0.02, lerp(0.92, 0.76, d), lerp(-0.4, -0.66, d)];
      legWorld(p, 'R', thigh, [0, 0.12, 1], [0.05, 1, 0.1]);
      const { hip, knee } = solveRig(p).R;
      const along = knee.clone().sub(hip).normalize();
      const front = v(0, 0, -1).addScaledVector(along, along.z).normalize();
      const on = (up: number, ahead: number, x: number) =>
        hip
          .clone()
          .addScaledVector(along, up)
          .addScaledVector(front, ahead)
          .add(v(x, 0, 0));
      ankleAt(p, 'L', on(0.31, 0.115, -0.03), [1, 0.25, 0.1], [-0.25, 0.85, -0.45]);
      for (const s of sides) {
        hand(p, s, on(0.24, -0.085, s === 'L' ? 0.035 : -0.035), { elbow: [1, -0.3, -0.3] });
      }
      const phase = deepenPhase(c);
      return out(ctx, p, phase, phase === 1 ? 0.95 : 0.45);
    }
  }
};

// ---------------------------------------------------------------------------
// Draped over a yoga block, soles together, and the knee-across twist
// ---------------------------------------------------------------------------

const draped: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const b = breath(c);
  const block = eq.use('yogaBlock').root;
  switch (o.variant) {
    case 'bridge': {
      const p = body({
        at: [0, MAT + 0.14 + 0.098, 0.1],
        lean: -Math.PI / 2 - 0.27,
        hips: { lean: -Math.PI / 2 - 0.1 },
        neck: [0.3, 0, 0],
      });
      block.position.set(0, MAT, 0.12);
      hookFeet(p, 0.11, 0.46);
      restArms(p, 0.3);
      return out(ctx, p, quarter(c), 0.4 + 0.1 * b);
    }
    case 'cobbler': {
      const p = lie({ curve: 0.004 + 0.012 * b });
      for (const s of sides) {
        const m = s === 'L' ? 1 : -1;
        const at = v(m * 0.066, 0.075, p.pelvis.z + 0.43);
        ankleAt(p, s, at, [m, 0.62, 0], [m * 0.15, 0.1, 1]);
      }
      const { hip, knee } = solveRig(p).L;
      const under = hip.clone().lerp(knee, 0.72);
      block.position.set(under.x + 0.02, MAT, under.z);
      block.rotation.y = 0.9;
      restArms(p, 0.7);
      return out(ctx, p, quarter(c), 0.4 + 0.1 * b);
    }
    case 'fish': {
      const p = body({
        at: [0, 0.125, 0.14],
        lean: -Math.PI / 2 + 0.36,
        hips: { lean: -Math.PI / 2 + 0.05 },
        curve: 0.03 + 0.006 * b,
        neck: [-0.75, 0, 0],
      });
      block.position.set(0, MAT, p.ribcage.z - 0.02);
      block.rotation.y = Math.PI / 2;
      for (const s of sides) {
        flatLeg(p, s, 0.1, 0.4);
        const m = s === 'L' ? 1 : -1;
        const { shoulder } = solveRig(p)[s];
        hand(p, s, [shoulder.x + m * 0.45, 0.055, shoulder.z + 0.04], {
          elbow: [0, -1, -0.3],
          flat: [0, -1, 0],
          fingers: [m, 0, 0.1],
        });
      }
      return out(ctx, p, quarter(c), 0.45 + 0.1 * b);
    }
    default: {
      const p = body({
        at: [0, 0.125, 0.14],
        lean: -Math.PI / 2 + 0.34,
        hips: { lean: -Math.PI / 2 + 0.05 },
        curve: 0.035 + 0.006 * b,
        neck: [-0.35, 0, 0],
      });
      block.position.set(0, MAT, p.ribcage.z + 0.06);
      hookFeet(p, 0.13, 0.44);
      for (const s of sides) handOn(p, s, 'chest', [0.05, 0.2, -0.13], { elbow: [1, 0.35, 0.1] });
      return out(ctx, p, quarter(c), 0.45 + 0.1 * b);
    }
  }
};

const kneeAcross: Motion = (ctx) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const b = breath(c);
  const p = lie({
    at: [0.07, 0.19, 0.12],
    hips: { lean: BACK, side: 0, twist: -1.3 },
    lean: BACK - 0.08,
    twist: -0.1,
    neck: [0.1, 0, 0.75],
  });
  const down = (MAT + 0.075 - solveRig(p).R.hip.y) / 0.83;
  legWorld(p, 'R', [0.02, down, 1], [0.02, down, 1], [0.35, 0.85, 0.1]);
  const thigh = v(-0.33, 0.095 - 0.004 * b, 0.16).sub(solveRig(p).L.hip);
  legWorld(p, 'L', [thigh.x, thigh.y, thigh.z], [-0.12, -0.01, 1], [-0.9, 0, 0.4]);
  restArms(p, Math.PI / 2 - 0.05);
  return out(ctx, p, quarter(c), 0.45 + 0.1 * b);
};

export const SUPINE = {
  legs_on_box: boxBreathing,
  floor_rest: floorRest,
  banded_leg: bandedLeg,
  leg_raise_pulses: legRaisePulses,
  iron_cross: ironCross,
  knees_in: kneesIn,
  yoga_block_drape: draped,
  knee_across: kneeAcross,
} satisfies Record<string, Motion>;
