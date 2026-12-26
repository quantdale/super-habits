import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  arm,
  armsCrossed,
  benchSit,
  body,
  breath,
  foot,
  hand,
  handOn,
  leg,
  legWorld,
  lerp,
  longSit,
  mat,
  MAT,
  mix,
  out,
  quarter,
  ramp,
  setRep,
  sides,
  spot,
  stand,
  sway,
  tallKneel,
  TAU,
  v,
  wallFace,
  type Motion,
  type Phase,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';

/** Middle of a roller resting on the mat, and its top. */
export const ROLLER_Y = MAT + 0.075;
export const ROLLER_TOP = MAT + 0.15;
/** Top of a ball resting on the mat. */
export const BALL_TOP = MAT + 0.066;

/**
 * Set up, roll to the far end, stay on the tight spot, roll back. `d` is the roll and `work` pulses
 * twice while the body stays put, for ankle pumps, knee bends and turns.
 */
function rollBeat(c: number): { d: number; work: number; phase: Phase } {
  const held = Math.min(1, Math.max(0, (c - 0.4) / 0.28));
  return {
    d: ramp(c, 0.08, 0.4) - ramp(c, 0.68, 0.98),
    work: 0.5 - 0.5 * Math.cos(held * TAU * 2),
    phase: c < 0.08 ? 0 : c < 0.4 ? 1 : c < 0.68 ? 2 : 3,
  };
}

export function roller(eq: EquipmentSet, x: number, z: number, lengthwise = false) {
  const root = eq.use('foamRoller').root;
  root.position.set(x, ROLLER_Y, z);
  root.rotation.y = lengthwise ? Math.PI / 2 : 0;
  return root;
}

/** Hands flat on the mat behind the hips, fingers pointing away. */
export function propBehind(p: RigPose, z: number, x = 0.24) {
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    hand(p, s, [m * x, 0.034, z], {
      elbow: [0.3, 0, -1],
      flat: [0, 1, 0],
      fingers: [m * 0.3, 0, -1],
    });
  }
}

/** Rests one shin or ankle on top of the other leg. */
export function crossOver(p: RigPose, along: number) {
  const { knee, ankle } = solveRig(p).L;
  const spotOn = knee.clone().lerp(ankle, along);
  foot(p, 'R', spotOn.add(v(0.0, 0.155, 0.03)), [-0.1, 1, 0.25], [-0.75, 0.75, 0.2]);
}

/** Back of the legs over a crosswise roller, weight on the hands. */
const rollBackOfLegs: Motion = (ctx, o) => {
  const { d, work, phase } = rollBeat(ctx.cycle01);
  mat(ctx.eq);
  const calf = o.variant?.startsWith('calf') ?? false;
  const single = o.variant?.endsWith('single') ?? false;
  const u = lerp(-0.15, 0.15, d);
  const hips = calf ? 0.185 : 0.272;
  const p = body({ at: [0, hips, -0.32 + u], lean: calf ? -0.62 : -0.86, hips: { lean: -0.1 } });
  const turn = single ? 0 : 0.5 * Math.sin(work * Math.PI) * (phase === 2 ? 1 : 0);
  const pump = calf && single ? work : 0;
  const rise = calf ? 0.055 : -0.05;
  for (const s of sides) {
    const line: Vec3 = [single ? 0.02 : 0.03, rise, 1];
    legWorld(p, s, line, line, [turn, 1, lerp(0.12, 0.9, pump)]);
  }
  if (single) crossOver(p, calf ? 0.62 : 0.8);
  roller(ctx.eq, 0, (calf ? 0.3 : -0.1) + u / 2);
  propBehind(p, calf ? -0.62 : -0.68);
  return out(ctx, p, phase, 0.55 + 0.25 * work);
};

/** Glute roll in a figure four, leaning onto the crossed side. */
const rollGlute: Motion = (ctx) => {
  const { d, phase } = rollBeat(ctx.cycle01);
  mat(ctx.eq);
  const u = lerp(-0.07, 0.07, d);
  const p = body({
    at: [0.02, ROLLER_TOP + 0.095, -0.12 + u],
    lean: -0.52,
    side: 0.2,
    hips: { lean: -0.3, side: 0.16 },
    neck: [0.2, -0.12, 0],
  });
  foot(p, 'R', [-0.12, 0.026, 0.42], [-0.08, 0, 1], [-0.1, 1, 0.4]);
  // Left ankle rests across the right knee.
  const { knee } = solveRig(p).R;
  foot(p, 'L', knee.clone().add(v(0.09, 0.1, 0.02)), [-0.7, 0.5, 0.5], [0.95, 0.35, 0.3]);
  roller(ctx.eq, 0, -0.12 + u / 2);
  hand(p, 'L', [0.3, 0.034, -0.52], {
    elbow: [0.3, 0, -1],
    flat: [0, 1, 0],
    fingers: [0.4, 0, -1],
  });
  handOn(p, 'R', 'hips', [0.02, 0.16, 0.38], { elbow: [0.7, -0.3, -0.4] });
  return out(ctx, p, phase, 0.6);
};

/** Side-lying on the left with the head to the figure's own left and the chest to the camera. */
export function sideLying(
  hipY: number,
  x: number,
  tilt = 0,
  twist = 0,
  neck: Vec3 = [0, 0, 0],
): RigPose {
  return body({ at: [x, hipY, 0], side: Math.PI / 2 - tilt, twist, neck });
}
/** Left forearm on the mat in front, taking the weight of the trunk. */
export function proppedForearm(p: RigPose) {
  const sh = p.ribcage.clone().addScaledVector(p.torsoRight, -0.196);
  hand(p, 'L', [sh.x + 0.06, 0.05, sh.z + 0.24], { elbow: [0.2, -0.1, -1] });
  p.elbowPoleL = v(0.1, -1, -0.15);
}

const rollOuterLeg: Motion = (ctx, o) => {
  const { d, phase } = rollBeat(ctx.cycle01);
  mat(ctx.eq, 0, 0, Math.PI / 2);
  const calf = o.variant === 'calf';
  const u = lerp(-0.11, 0.11, d);
  const p = calf
    ? sideLying(0.17, 0.12 + u, 0.72, 0.1, [0, -0.35, 0])
    : sideLying(0.26, 0.05 + u, 0.42, 0.12, [0, -0.3, 0]);
  // Lower leg straight out over the roller, top foot planted in front as the pressure valve.
  const low: Vec3 = [-1, calf ? 0.07 : -0.02, 0.05];
  legWorld(p, 'L', low, low, [-0.2, -0.05, 1]);
  foot(p, 'R', [p.pelvis.x - (calf ? 0.12 : 0.22), 0.026, 0.36], [0.15, 0, 1], [0.1, 1, 0.45]);
  roller(ctx.eq, (calf ? -0.5 : -0.17) + u / 2, 0, true);
  proppedForearm(p);
  hand(p, 'R', [p.ribcage.x - 0.12, 0.034, 0.36], {
    elbow: [0.6, -0.4, 0],
    flat: [0, 1, 0],
    fingers: [0.4, 0, 1],
  });
  return out(ctx, p, phase, 0.6);
};

const rollLat: Motion = (ctx) => {
  const { d, work, phase } = rollBeat(ctx.cycle01);
  mat(ctx.eq, 0, 0, Math.PI / 2);
  const u = lerp(-0.05, 0.05, d);
  const p = sideLying(0.165, -0.2 + u, 0.42, 0.16 * (work - 0.3), [0, 0.1, 0]);
  legWorld(p, 'L', [-0.8, 0.02, 0.6], [-0.7, 0.02, -0.7], [-0.7, 0, 0.5]);
  legWorld(p, 'R', [0.7, -0.08, 0.72], [0.7, -0.12, -0.7], [0.7, 0, 0.5]);
  roller(ctx.eq, 0.09 + u / 2, 0, true);
  arm(p, 'L', [0.42, 1, 0.12], [0.38, 1, 0.1]);
  hand(p, 'R', [p.ribcage.x - 0.12, 0.034, 0.36], {
    elbow: [0.6, -0.4, 0],
    flat: [0, 1, 0],
    fingers: [0.4, 0, 1],
  });
  return out(ctx, p, phase, 0.6);
};

// ---------------------------------------------------------------------------
// Face down on the forearms
// ---------------------------------------------------------------------------

/** Forearms on the mat, elbows under the shoulders. */
export function onForearms(p: RigPose, z: number) {
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    hand(p, s, [m * 0.16, 0.055, z], {});
    p[`elbowPole${s}`] = v(m * 0.2, -1, -0.4);
  }
}

const rollFrontOfHips: Motion = (ctx, o) => {
  const { d, work, phase } = rollBeat(ctx.cycle01);
  const { eq } = ctx;
  mat(eq);
  const kind = o.variant ?? 'quads';
  if (kind === 'adductor') {
    const u = lerp(0.07, -0.07, d);
    const p = body({ at: [-0.12 + u, 0.2, -0.12], lean: 1.42, neck: [-0.35, 0, 0], curve: -0.01 });
    legWorld(p, 'L', [1, 0.06, 0.12], [0.25, -0.28, -1], [0.1, -0.2, -1]);
    legWorld(p, 'R', [0.12, -0.16, -1], [0.06, -0.08, -1], [0, -0.95, -0.2]);
    roller(eq, 0.18 + u / 2, -0.1, true);
    onForearms(p, 0.55);
    return out(ctx, p, phase, 0.6);
  }
  const pocket = kind === 'hip_pocket';
  const range = pocket ? 0.05 : 0.13;
  const u = lerp(range, -range, d);
  const p = body({
    at: [0, pocket ? ROLLER_TOP + 0.105 : 0.262, (pocket ? -0.1 : 0.02) + u],
    lean: 1.43,
    twist: pocket ? -0.5 : 0,
    neck: [-0.4, 0, 0],
  });
  const bend = kind === 'quad_single' ? work * 1.5 : 0;
  const straight: Vec3 = [0.03, pocket ? -0.16 : -0.03, -1];
  legWorld(
    p,
    'L',
    straight,
    [0.03, Math.sin(bend) - 0.03, -Math.cos(bend)],
    [pocket ? 0.9 * (work - 0.5) : 0.03, pocket ? -0.7 : Math.sin(bend) - 0.12, -Math.cos(bend)],
  );
  if (kind === 'quads') {
    legWorld(p, 'R', straight, straight, [0.03, -0.12, -1]);
  } else {
    // The free leg rests out to the side and takes some of the load.
    legWorld(
      p,
      'R',
      pocket ? [0.8, -0.42, 0.25] : [1, -0.42, 0.12],
      [0.1, -0.1, -1],
      [0.1, -0.5, -1],
    );
  }
  roller(eq, 0, (pocket ? -0.1 : -0.16) + u / 2);
  onForearms(p, pocket ? 0.52 : 0.62);
  return out(ctx, p, phase, 0.6);
};

const rollShin: Motion = (ctx) => {
  const { d, phase } = rollBeat(ctx.cycle01);
  mat(ctx.eq);
  const u = lerp(-0.09, 0.09, d);
  const p = body({ at: [0, 0.5, -0.12 + u], lean: 1.4, neck: [-0.2, 0, 0] });
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    hand(p, s, [m * 0.2, 0.034, 0.32], {
      flat: [0, 1, 0],
      fingers: [0, 0, 1],
      elbow: [0.4, 0, -0.4],
    });
  }
  // The right knee stays down; the left shin rides on the roller, turned slightly out.
  legWorld(p, 'R', [0, -1, -0.2 - u * 1.6], [0, 0, -1], [0, -0.3, -1]);
  legWorld(p, 'L', [0.06, -0.62, 0.72 - u], [-0.08, -0.05, -1], [-0.3, -0.25, -1]);
  roller(ctx.eq, 0.24, 0.02 + u / 2);
  return out(ctx, p, phase, 0.6);
};

// ---------------------------------------------------------------------------
// Face up over the roller. Head toward -Z.
// ---------------------------------------------------------------------------

export const feetFlat = (p: RigPose, z: number, x = 0.13) => {
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    foot(p, s, [m * x, MAT + 0.002, z], [m * 0.08, 0, 1], [m * 0.06, 1, 0.4]);
  }
};

const rollUpperBack: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  switch (o.variant) {
    case 'extension': {
      const { d, phase } = setRep(c);
      const p = body({
        at: [0, 0.13, 0.26],
        lean: -Math.PI / 2 + lerp(0.62, 0.28, d),
        hips: { lean: -Math.PI / 2 + 0.25 },
        curve: lerp(0, 0.08, d),
        neck: [lerp(0.25, -0.12, d), 0, 0],
      });
      feetFlat(p, 0.66);
      for (const s of sides) {
        handOn(p, s, 'chest', [0.09, 0.2, -0.05], { elbow: [0.45, 0.35, 1] });
      }
      roller(eq, 0, -0.06);
      return out(ctx, p, phase, 0.4 + 0.5 * d);
    }
    case 'erector': {
      const { d, phase } = rollBeat(c);
      const u = lerp(-0.045, 0.045, d);
      const p = body({
        at: [0, 0.17, 0.12 + u],
        lean: -0.98,
        side: 0.24,
        twist: 0.35,
        neck: [0.3, -0.1, -0.2],
      });
      feetFlat(p, 0.56);
      hand(p, 'L', [0.36, 0.05, -0.12], {});
      p.elbowPoleL = v(0.2, -1, -0.6);
      hand(p, 'R', [-0.34, 0.034, -0.25], {
        elbow: [0.3, 0, -1],
        flat: [0, 1, 0],
        fingers: [-0.4, 0, -1],
      });
      roller(eq, 0.05, 0.0 + u / 2);
      return out(ctx, p, phase, 0.6);
    }
    case 'snow_angel': {
      const { d, phase } = setRep(c);
      const p = body({ at: [0, ROLLER_TOP + 0.098, 0.18], lean: -Math.PI / 2 });
      feetFlat(p, 0.66, 0.24);
      const a = lerp(-1.05, 1.2, d);
      for (const s of sides) {
        const line: Vec3 = [Math.cos(a), Math.sin(a), -0.3];
        arm(p, s, line);
        p[`handPosture${s}`] = 'flat';
        p[`handPalmNormal${s}`] = v(0, -1, 0);
      }
      // A full-length roller, from the tailbone to the head.
      roller(eq, 0, -0.07, true).scale.x = 1.7;
      return out(ctx, p, phase, 0.4 + 0.5 * d);
    }
    case 'neck': {
      const { d, phase } = sway(c);
      const p = body({ at: [0, 0.13, 0.28], lean: -Math.PI / 2, neck: [0.5, 0, 0.35 * d] });
      feetFlat(p, 0.72);
      for (const s of sides) handOn(p, s, 'chest', [0.05, -0.22, 0.13], { elbow: [1, -0.2, -0.2] });
      const root = roller(eq, 0, -0.345);
      root.scale.set(0.8, 0.72, 0.72);
      root.position.y = MAT + 0.054;
      return out(ctx, p, phase, 0.4 + 0.2 * breath(c));
    }
    default: {
      const { d, phase } = rollBeat(c);
      const u = lerp(-0.1, 0.1, d);
      const p = body({
        at: [0, 0.3, 0.2 + u],
        lean: -Math.PI / 2 - 0.02,
        neck: [0.45, 0, 0],
      });
      feetFlat(p, 0.6);
      armsCrossed(p);
      roller(eq, 0, -0.17 + u / 2);
      return out(ctx, p, phase, 0.6);
    }
  }
};

// ---------------------------------------------------------------------------
// Lacrosse ball on the floor or a bench
// ---------------------------------------------------------------------------

export const ball = (eq: EquipmentSet, x: number, y: number, z: number) =>
  eq.use('lacrosseBall').root.position.set(x, y, z);

const ballLegs: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const { d, work, phase } = rollBeat(c);
  switch (o.variant) {
    case 'calf': {
      mat(eq);
      const p = longSit(-0.3);
      const line: Vec3 = [0.02, 0.025, 1];
      legWorld(p, 'L', line, line, [0, 1, lerp(0.05, 0.95, work)]);
      foot(p, 'R', [-0.14, MAT + 0.002, 0.08], [-0.05, 0, 1], [-0.1, 1, 0.3]);
      const { knee, ankle } = solveRig(p).L;
      const on = knee.lerp(ankle, lerp(0.35, 0.45, d));
      ball(eq, on.x, MAT, on.z);
      propBehind(p, -0.68);
      return out(ctx, p, phase, 0.6 + 0.2 * work);
    }
    case 'hamstring': {
      const lift = setRep(c);
      const p = benchSit(eq, 0.12, 0, { at: [0, 0.565, 0] });
      const bend = lerp(-1.45, 0.02, lift.d);
      leg(
        p,
        'L',
        [0.06, 0.02, 1],
        [0.03, Math.sin(bend), Math.cos(bend)],
        [0, Math.cos(bend) + 0.1, -Math.sin(bend) + 0.2],
      );
      ball(eq, 0.115, 0.44, 0.12);
      for (const s of sides) {
        hand(p, s, [s === 'L' ? 0.3 : -0.3, 0.462, -0.04], {
          elbow: [0.5, 0, -0.8],
          flat: [0, 1, 0],
          fingers: [0, 0, 1],
        });
      }
      return out(ctx, p, lift.phase, 0.4 + 0.5 * lift.d);
    }
    case 'vmo':
    case 'tfl': {
      mat(eq);
      const hip = o.variant === 'tfl';
      const p = body({
        at: [0, hip ? 0.2 : 0.17, -0.1],
        lean: 1.4,
        twist: hip ? -0.42 : 0,
        neck: [-0.4, 0, 0],
      });
      const bend = hip ? 0.35 : work * 1.6;
      const open = hip ? 0.65 * work : 0;
      legWorld(
        p,
        'L',
        [0.06 + open, hip ? -0.16 : -0.08, -1],
        [0.03 + open * 0.2, Math.sin(bend) * (hip ? 0.2 : 1), -Math.cos(bend)],
        [0, hip ? -0.3 : Math.sin(bend) - 0.2, -1],
      );
      legWorld(p, 'R', [1, hip ? -0.32 : -0.24, 0.1], [0.05, -0.03, -1], [0, -0.4, -1]);
      const rig = solveRig(p).L;
      const on = rig.hip.clone().lerp(rig.knee, hip ? 0.08 : 0.8);
      ball(eq, on.x + (hip ? 0.02 : -0.03), MAT, hip ? on.z + 0.05 : on.z);
      onForearms(p, 0.55);
      return out(ctx, p, phase, 0.6);
    }
    case 'piriformis': {
      mat(eq);
      const a = c * TAU * 2;
      const p = body({
        at: [0.02 + 0.018 * Math.cos(a), BALL_TOP + 0.085, -0.15 + 0.018 * Math.sin(a)],
        lean: -0.42,
        side: 0.1,
        hips: { lean: -0.2, side: 0.12 },
        neck: [0.2, 0, 0],
      });
      foot(p, 'R', [-0.12, 0.026, 0.36], [-0.05, 0, 1], [-0.05, 1, 0.4]);
      const { knee } = solveRig(p).R;
      foot(p, 'L', knee.clone().add(v(0.09, 0.1, 0.02)), [-0.7, 0.5, 0.5], [0.95, 0.35, 0.3]);
      ball(eq, 0.11, MAT, -0.17);
      propBehind(p, -0.52);
      return out(ctx, p, quarter(c), 0.6);
    }
    default: {
      // Upper outer hip: rolled onto the left side, sweeping the lower knee open and closed.
      mat(eq);
      const p = body({
        at: [0, BALL_TOP + 0.12, -0.12],
        lean: -0.5,
        side: 0.42,
        twist: 0.1,
        hips: { lean: -0.2, side: 0.62, twist: 0.1 },
        neck: [0.1, -0.35, 0],
      });
      foot(p, 'R', [-0.05, 0.026, 0.36], [0, 0, 1], [0, 1, 0.4]);
      const open = lerp(0.35, 1.05, d);
      legWorld(p, 'L', [open, 0.12, 0.8], [-0.55 - 0.3 * d, -0.22, 0.45], [-0.2, 0.1, 1]);
      p.footL.y = Math.max(p.footL.y, MAT + 0.04);
      ball(eq, 0.16, MAT, -0.13);
      hand(p, 'L', [0.42, 0.034, -0.42], {
        elbow: [0.3, 0, -1],
        flat: [0, 1, 0],
        fingers: [0.6, 0, -1],
      });
      hand(p, 'R', [-0.2, 0.034, -0.45], {
        elbow: [0.3, 0, -1],
        flat: [0, 1, 0],
        fingers: [-0.3, 0, -1],
      });
      return out(ctx, p, phase, 0.6);
    }
  }
};

const ballFoot: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const heel = o.variant === 'heel';
  const { d, work, phase } = rollBeat(c);
  const p = body({ at: [-0.05, 0.876, 0.02], lean: 0.03, neck: [0.4, 0, 0] });
  foot(p, 'R', [-0.13, 0.002, -0.08], [-0.05, 0, 1], [-0.05, 0, 1]);
  const at = v(0.12, 0, 0.16);
  ball(eq, at.x, 0.002, at.z);
  if (heel) {
    // Ball under the front of the heel, forefoot near the floor, rocking side to side.
    const rock = 0.028 * Math.sin(ramp(c, 0.1, 0.62) * TAU * 1.5) * (c < 0.62 ? 1 : 0);
    const toes = ramp(c, 0.62, 0.74) - ramp(c, 0.84, 0.98);
    foot(
      p,
      'L',
      [at.x + rock, 0.066, at.z - 0.01],
      [0.04 + rock * 3, lerp(-0.3, 0.12, toes), 1],
      [0.05, 0.2, 1],
    );
    const beat: Phase = c < 0.1 ? 0 : c < 0.62 ? 1 : c < 0.9 ? 2 : 3;
    handOnHip(p);
    return out(ctx, p, beat, 0.55);
  }
  // The ball travels under the sole from the heel to the ball of the foot.
  const under = lerp(-0.02, 0.12, d);
  foot(
    p,
    'L',
    [at.x, 0.066 + 0.01 * d, at.z - under],
    [0.04, lerp(-0.22, 0.2, d) - 0.12 * work * (phase === 2 ? 1 : 0), 1],
    [0.05, 0.2, 1],
  );
  handOnHip(p);
  return out(ctx, p, phase, 0.55);
};
const handOnHip = (p: RigPose) => {
  for (const s of sides) handOn(p, s, 'hips', [0.17, 0.08, 0.03], { elbow: [0.9, 0.05, -0.45] });
};

/** Forearm resting on a ball on a box, the other hand pressing down on it. */
const ballForearm: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const { d, work, phase } = rollBeat(c);
  const extensor = o.variant === 'extensor';
  mat(eq, 0, -0.35);
  const p = tallKneel({ at: [0, 0.5, -0.24], lean: 0.55, hips: { lean: 0 }, neck: [0.35, 0, 0] });
  eq.use('plyoBox').root.position.set(0, 0, 0.36);
  const slide = lerp(-0.03, 0.05, d);
  hand(p, 'L', [0.12, 0.62, 0.3 + slide], { elbow: [0.3, -1, -0.8] });
  p.handPostureL = 'flat';
  const bend = lerp(-0.25, 0.7, work) * (extensor ? 1 : -1);
  p.handForwardL = v(-0.15, extensor ? Math.sin(bend) : Math.sin(-bend), 1).normalize();
  p.handPalmNormalL = v(0, extensor ? -1 : 1, 0);
  const { elbow, hand: grip } = solveRig(p).L;
  const on = elbow.clone().lerp(grip, 0.45);
  ball(eq, on.x, 0.51, 0.18);
  hand(p, 'R', on.clone().add(v(-0.01, 0.055, 0.06)), {
    elbow: [0.9, -0.3, 0],
    flat: [0, 1, 0],
    fingers: [1, 0, 0.2],
  });
  return out(ctx, p, phase, 0.6);
};

// ---------------------------------------------------------------------------
// Lacrosse ball around the shoulder
// ---------------------------------------------------------------------------

/** Puts the ball against a wall, its middle at a point given in the chest frame. */
export function ballOn(eq: EquipmentSet, p: RigPose, s: Side, at: Vec3) {
  const on = spot(p, 'chest', s, at);
  ball(eq, on.x, on.y - 0.033, on.z);
  return on;
}

const ballShoulder: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const { d, phase } = setRep(c);
  switch (o.variant) {
    case 'pec': {
      const p = stand({ at: [0, 0.875, 0], lean: 0.06 });
      const on = ballOn(eq, p, 'L', [0.13, -0.05, 0.135]);
      wallFace(eq, 'front', on.z + 0.033);
      const a = lerp(-1.25, 1.1, d);
      arm(p, 'L', [Math.cos(a), Math.sin(a), -0.12]);
      arm(p, 'R', [0.18, -1, -0.1], [0.12, -1, 0.1]);
      return out(ctx, p, phase, 0.4 + 0.5 * d);
    }
    case 'upper_trap': {
      const p = stand({
        at: [0, 0.8, 0],
        lean: -0.12,
        hips: { lean: 0 },
        neck: [0.25 * d, -0.5 * d, 0],
      });
      for (const s of sides) {
        foot(p, s, [s === 'L' ? 0.13 : -0.13, 0.002, 0.24], [0, 0, 1], [0, 0.2, 1]);
      }
      const on = ballOn(eq, p, 'L', [0.09, 0.0, -0.13]);
      wallFace(eq, 'behind', on.z - 0.033);
      const a = lerp(-1.4, 1.35, d);
      arm(p, 'L', [0.2, Math.sin(a), Math.cos(a)]);
      arm(p, 'R', [0.14, -1, 0.1], [0.06, -1, 0.2]);
      return out(ctx, p, phase, 0.4 + 0.5 * d);
    }
    case 'rhomboid': {
      mat(eq);
      const p = body({ at: [0, 0.14, 0.24], lean: -Math.PI / 2 + 0.05, neck: [0.25, 0, 0] });
      feetFlat(p, 0.68);
      ballOn(eq, p, 'L', [0.06, -0.09, -0.13]);
      // Across the chest first, then overhead.
      const cross = ramp(c, 0.08, 0.32) - ramp(c, 0.38, 0.7);
      const high = ramp(c, 0.38, 0.7) - ramp(c, 0.74, 0.99);
      const rest: Vec3 = [0.35, -0.6, 0.72];
      const line = mix(mix(rest, [-0.75, 0.05, 0.75], cross), [0.05, 1, 0.12], high);
      arm(p, 'L', line, mix(line, [-1, 0.1, 0.45], 0.12 + cross * 0.45));
      handOn(p, 'R', 'chest', [0.05, -0.3, 0.13], { elbow: [1, -0.2, -0.2] });
      const beat: Phase = c < 0.1 ? 0 : c < 0.42 ? 1 : c < 0.74 ? 2 : 3;
      return out(ctx, p, beat, 0.6);
    }
    case 'rear_delt': {
      // Turned so the back of the left shoulder meets the wall.
      const p = stand({ at: [0, 0.876, 0], yaw: -0.75, neck: [0, 0, -0.2] });
      for (const s of sides) {
        const m = s === 'L' ? 1 : -1;
        const f = v(m * 0.12, 0.002, 0.03).applyAxisAngle(v(0, 1, 0), -0.75);
        foot(p, s, f, [-0.68, 0, 0.73], [-0.68, 0.1, 0.73]);
      }
      const on = ballOn(eq, p, 'L', [0.235, -0.05, -0.085]);
      wallFace(eq, 'left', on.x + 0.033);
      const line = mix([0.75, -0.25, 1], [-0.85, -0.05, 0.62], d);
      arm(p, 'L', line, mix(line, [-1, 0, 0.3], d * 0.6));
      arm(p, 'R', [0.16, -1, 0], [0.1, -1, 0.15]);
      return out(ctx, p, phase, 0.4 + 0.5 * d);
    }
    case 'teres': {
      const p = stand({ at: [0, 0.876, 0], side: 0.05, hips: { side: 0 } });
      const on = ballOn(eq, p, 'L', [0.2, -0.14, -0.02]);
      wallFace(eq, 'left', on.x + 0.033);
      const a = lerp(-0.4, 1.5, d);
      arm(p, 'L', [-0.16, Math.sin(a), Math.cos(a)]);
      arm(p, 'R', [0.16, -1, 0], [0.1, -1, 0.15]);
      return out(ctx, p, phase, 0.4 + 0.5 * d);
    }
    default: {
      // Back of the shoulder blade: rolled toward the left, elbow out, forearm wiping up and down.
      mat(eq);
      const beat = sway(c);
      const p = body({
        at: [0, 0.15, 0.24],
        lean: -Math.PI / 2 + 0.04,
        twist: 0.3,
        neck: [0.2, 0, 0.1],
      });
      feetFlat(p, 0.66);
      ballOn(eq, p, 'L', [0.13, -0.13, -0.12]);
      const a = beat.d * 0.95;
      const upper = v(1, 0.12, 0.05).normalize();
      leftArmWorld(p, upper, v(0, Math.cos(a), -Math.sin(a)));
      handOn(p, 'R', 'chest', [0.05, -0.3, 0.13], { elbow: [1, -0.2, -0.2] });
      return out(ctx, p, beat.phase, 0.6);
    }
  }
};

/** Aims the left arm by world directions. */
function leftArmWorld(p: RigPose, upper: ReturnType<typeof v>, fore: ReturnType<typeof v>) {
  const toLocal = (d: ReturnType<typeof v>): Vec3 => {
    const up = v().crossVectors(p.torsoRight, p.torsoForward);
    return [-d.dot(p.torsoRight), d.dot(up), d.dot(p.torsoForward)];
  };
  arm(p, 'L', toLocal(upper), toLocal(fore));
}

export const RELEASE = {
  roll_back_of_legs: rollBackOfLegs,
  roll_glute: rollGlute,
  roll_outer_leg: rollOuterLeg,
  roll_lat: rollLat,
  roll_front_of_hips: rollFrontOfHips,
  roll_shin: rollShin,
  roll_upper_back: rollUpperBack,
  ball_legs: ballLegs,
  ball_foot: ballFoot,
  ball_forearm: ballForearm,
  ball_shoulder: ballShoulder,
} satisfies Record<string, Motion>;
