import { showTurfTrack } from '@/reboot/workout/studio3d/animations/builders/common';
import { keyframes } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  alternate,
  arm,
  arms,
  body,
  dir,
  foot,
  legWorld,
  lerp,
  mix,
  out,
  ramp,
  sides,
  v,
  type Motion,
  type Phase,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';

/**
 * Travelling warm-ups. The figure stays in view while the turf runs underneath, and a planted foot
 * always moves with the turf. Each half of the loop is one step: the left leg works while the right
 * stands, then the mirror image.
 */

/** Metres the turf travels in one step. Two steps are a whole number of 0.45 m stripe gaps. */
const STEP = 0.45;

type FootFrame = { at: Vec3; toe: Vec3; knee: Vec3 };

const blendFoot = (a: FootFrame, b: FootFrame, t: number): FootFrame => ({
  at: mix(a.at, b.at, t),
  toe: mix(a.toe, b.toe, t),
  knee: mix(a.knee, b.knee, t),
});
const setFoot = (p: RigPose, s: Side, f: FootFrame) => foot(p, s, f.at, f.toe, f.knee);

/** Where the left leg ends up when it is aimed by world directions. */
function legFrame(p: RigPose, thigh: Vec3, shin: Vec3, toe: Vec3): FootFrame {
  legWorld(p, 'L', thigh, shin, toe);
  const [f, k] = [p.footL, p.kneePoleL];
  const t = dir(toe);
  return { at: [f.x, f.y, f.z], toe: [t.x, t.y, t.z], knee: [k.x, k.y, k.z] };
}

/** A planted foot `back` metres behind the hips, heel peeling up as it trails. */
function trailing(m: number, back: number): FootFrame {
  const peel = ramp(back, 0.1, STEP);
  return {
    at: [m * 0.08, 0.002 + 0.1 * peel, -back + 0.03 * peel],
    toe: [m * 0.04, -0.75 * peel, 1],
    knee: [m * 0.05, -0.1 * peel, 1],
  };
}

type Lift = {
  /** The working leg in the air; `w` runs 0 to 1 through the hold. */
  leg: (p: RigPose, w: number) => FootFrame;
  /** Arms and trunk details; `up` is 1 while the leg is fully lifted. */
  arms: (p: RigPose, up: number, w: number) => void;
  lean?: number;
  /** When the leg starts to come down. */
  release?: number;
};

const walkingArms = (p: RigPose) => arms(p, [0.14, -1, 0.05], [0.08, -0.95, 0.35]);

const LIFTS: Record<string, Lift> = {
  knee_hug: {
    leg: (p) => legFrame(p, [-0.05, 0.72, 0.72], [0, -1, -0.05], [0, 0.15, 1]),
    arms: (p, up) => {
      walkingArms(p);
      const { knee } = solveRig(p).L;
      for (const s of sides) {
        const m = s === 'L' ? 1 : -1;
        p[`hand${s}`].lerp(knee.clone().add(v(m * 0.055, -0.075, 0.055)), up);
        p[`elbowPole${s}`].lerp(v(m * 0.8, -0.5, -0.4), up);
      }
    },
  },
  quad_pull: {
    leg: (p) => legFrame(p, [0, -1, -0.12], [0.02, 0.86, -0.5], [0, 0.5, 0.85]),
    arms: (p, up) => {
      walkingArms(p);
      const { ankle } = solveRig(p).L;
      p.handL.lerp(ankle.clone().add(v(0, 0.02, -0.035)), up);
      p.elbowPoleL.lerp(v(0.5, 0.1, -1), up);
      const reach = p.handR.clone();
      arm(
        p,
        'R',
        mix(mix([0.14, -1, 0.1], [0.3, 0, 1], up), mix([0.3, 0, 1], [0.08, 1, 0.05], up), up),
      );
      p.handR.lerp(reach, 1 - ramp(up, 0, 0.25));
    },
  },
  straight_kick: {
    leg: (p) => legFrame(p, [-0.06, 0.24, 1], [-0.06, 0.2, 1], [0, 1, 0]),
    release: 0.42,
    lean: 0.1,
    arms: (p, up) => {
      arms(p, [-0.12, 0, 1]);
      // The opposite hand dips to meet the leg.
      arm(p, 'R', mix([-0.12, 0, 1], [-0.42, -0.62, 1], up));
    },
  },
  cradle: {
    leg: (p) => legFrame(p, [0.55, 0.02, 0.84], [-0.96, 0.12, 0.22], [0.1, 0.35, 0.95]),
    arms: (p, up) => {
      walkingArms(p);
      const { knee, ankle } = solveRig(p).L;
      p.handL.lerp(knee.clone().add(v(0.05, -0.06, 0.02)), up);
      p.handR.lerp(ankle.clone().add(v(0.03, -0.06, 0.02)), up);
      p.elbowPoleL.lerp(v(0.8, -0.7, -0.2), up);
      p.elbowPoleR.lerp(v(-0.8, -0.7, -0.2), up);
    },
  },
  gate_open: {
    leg: (p, w) => {
      const a = w * 1.4;
      return legFrame(
        p,
        [Math.sin(a), 0.12, Math.cos(a)],
        [0.12 * w, -1, 0],
        [0.8 * w, 0.1, 1 - 0.7 * w],
      );
    },
    arms: (p, up) => {
      walkingArms(p);
      arms(
        p,
        mix([0.14, -1, 0.05], [0.8, -0.65, 0.1], up),
        mix([0.08, -0.95, 0.35], [0.6, -0.5, 0.45], up),
      );
    },
  },
  gate_close: {
    leg: (p, w) => {
      const a = (1 - w) * 1.4 - 0.22 * w;
      return legFrame(
        p,
        [Math.sin(a), 0.12, Math.cos(a)],
        [0.12 * (1 - w), -1, 0],
        [0.8 * (1 - w), 0.1, 0.3 + 0.7 * w],
      );
    },
    arms: (p, up) => {
      walkingArms(p);
      arms(
        p,
        mix([0.14, -1, 0.05], [0.8, -0.65, 0.1], up),
        mix([0.08, -0.95, 0.35], [0.6, -0.5, 0.45], up),
      );
    },
  },
};

const scroll = (c: number, ground: number, step: number) => ((c < 0.5 ? 0 : step) + ground) / 0.45;

const walkingLift: Motion = (ctx, o) => {
  const c = ctx.cycle01;
  const kind = LIFTS[o.variant ?? 'knee_hug'];
  const release = kind.release ?? 0.6;
  const ground = (u: number) => STEP * ramp(u, release - 0.12, 1);
  const p = alternate(c, (u) => {
    const g = ground(u);
    const up = ramp(u, 0, 0.26) - ramp(u, release, 0.86);
    const w = ramp(u, 0.2, release + 0.04);
    const q = body({
      at: [-0.045 * up, 0.868 - 0.02 * (1 - up), -0.05 + 0.03 * up],
      lean: 0.02 + (kind.lean ?? 0) * up,
    });
    const air = kind.leg(q, w);
    const from = trailing(1, STEP);
    const land: FootFrame = {
      at: [0.08, 0.002, STEP - g],
      toe: [0.04, 0.25 * (1 - ramp(u, 0.84, 0.94)), 1],
      knee: [0.05, 0, 1],
    };
    setFoot(
      q,
      'L',
      u < 0.4
        ? blendFoot(from, air, ramp(u, 0, 0.26))
        : blendFoot(air, land, ramp(u, release, 0.86)),
    );
    setFoot(q, 'R', trailing(-1, g));
    kind.arms(q, up, w);
    return q;
  });
  const u = (c * 2) % 1;
  showTurfTrack(ctx.eq, { scrollCycle: scroll(c, ground(u), STEP), scrollDir: -1 });
  const phase: Phase = u < 0.2 ? 0 : u < release ? 1 : u < 0.86 ? 2 : 3;
  return out(ctx, p, phase, 0.6);
};

/** Heel planted ahead, hands sweep from behind the shin, past the shoe and up. */
const walkingScoop: Motion = (ctx) => {
  const c = ctx.cycle01;
  const ground = (u: number) =>
    STEP *
    keyframes(u, [
      [0, 0],
      [0.22, 0.4],
      [0.62, 0.4],
      [1, 1],
    ]);
  const g01 = (u: number) => (u >= 1 ? STEP : ground(u));
  const p = alternate(c, (u) => {
    const g = u > 0.62 ? STEP * lerp(0.4, 1, ramp(u, 0.62, 1)) : g01(u);
    const dig = ramp(u, 0.1, 0.36) - ramp(u, 0.5, 0.84);
    const sweep = ramp(u, 0.2, 0.7);
    const rise = ramp(u, 0.5, 0.8) - ramp(u, 0.86, 1);
    const q = body({
      at: [-0.02 * dig, lerp(0.85, 0.77, dig), -0.05 - 0.16 * dig],
      lean: 1.12 * dig,
      hips: { lean: 1.0 * dig },
      neck: [-0.2 * dig, 0, 0],
    });
    const from = trailing(1, STEP);
    const toes = 0.6 * (1 - ramp(u, 0.68, 0.84));
    const land: FootFrame = {
      at: [0.08, 0.002 + 0.05 * toes, STEP - g - 0.03 * toes],
      toe: [0.04, toes, 1],
      knee: [0.05, 0.2, 1],
    };
    const t = ramp(u, 0, 0.22);
    const f = blendFoot(from, land, t);
    setFoot(q, 'L', { ...f, at: [f.at[0], f.at[1] + 0.05 * Math.sin(Math.PI * t), f.at[2]] });
    setFoot(q, 'R', trailing(-1, g));
    // World directions: hanging behind, sweeping low past the shoe, then up overhead.
    const a = lerp(-0.35, 0.55, sweep) * dig;
    const turn = 1.12 * dig;
    const high = rise * 2.9;
    const angle = a + high + turn;
    arms(q, [0.06, -Math.cos(angle), Math.sin(angle)]);
    return q;
  });
  const u = (c * 2) % 1;
  const g = u > 0.62 ? STEP * lerp(0.4, 1, ramp(u, 0.62, 1)) : ground(u);
  showTurfTrack(ctx.eq, { scrollCycle: scroll(c, g, STEP), scrollDir: -1 });
  const phase: Phase = u < 0.22 ? 0 : u < 0.5 ? 1 : u < 0.84 ? 2 : 3;
  return out(ctx, p, phase, 0.6);
};

/** Each half runs from a lunge on the right leg to a lunge on the left leg. */
const LUNGE = 0.9;
const LONG_LUNGE = 1.125;
const FRONT = 0.42;

const walkingLunge: Motion = (ctx, o) => {
  const c = ctx.cycle01;
  const spider = o.variant === 'spiderman';
  const through = spider ? 0.32 : 0.52;
  const step = spider ? LONG_LUNGE : LUNGE;
  const ground = (u: number) => step * ramp(u, 0, through);
  const lungeFoot = (m: number, z: number): FootFrame => {
    const peel = ramp(-z, 0.05, 0.42);
    return {
      at: [m * (spider ? 0.2 : 0.1), 0.002 + 0.085 * peel, z],
      toe: [m * 0.04, -0.8 * peel, 1],
      knee: [m * 0.06, -0.3 * peel, 1],
    };
  };
  const p = alternate(c, (u) => {
    const g = ground(u);
    const t = ramp(u, 0.04, through - 0.02);
    const pass = Math.sin(Math.PI * ramp(u, 0, through)) ** 1.6;
    let q: RigPose;
    if (spider) {
      const drop = ramp(u, through + 0.02, 0.5) - ramp(u, 0.52, 0.66);
      const open = ramp(u, 0.52, 0.72) - ramp(u, 0.82, 0.97);
      q = body({
        at: [-0.08 * Math.max(drop, open), 0.44 + 0.3 * pass, -0.02],
        lean: lerp(1.2, 0.75, pass) + 0.1 * drop,
        twist: 0.95 * open - 0.25 * drop,
        hips: { lean: 0.8 - 0.4 * pass, twist: 0 },
        neck: [-0.3, 0, 0.3 * open],
      });
      for (const s of sides) {
        const m = s === 'L' ? 1 : -1;
        const floor = v(m * 0.09, 0.04, FRONT - 0.02);
        const lifted = q.ribcage.clone().add(v(m * 0.14, -0.3, 0.28));
        q[`hand${s}`] = floor.clone().lerp(lifted, pass);
        q[`elbowPole${s}`] = v(m * 0.5, -0.2, -0.5);
        if (pass < 0.02) {
          q[`handPosture${s}`] = 'flat';
          q[`handPalmNormal${s}`] = v(0, 1, 0);
          q[`handForward${s}`] = v(0, 0, 1);
        }
      }
      // Elbow toward the instep, then the same arm opens to the ceiling.
      q.handL.lerp(v(-0.14, 0.1, FRONT), drop);
      q.elbowPoleL.lerp(v(0.3, -1, 0.1), drop);
      if (open > 0) {
        const down = q.handL.clone();
        arm(
          q,
          'L',
          mix(
            mix([-0.2, 0.3, 0.95], [0.35, 0.75, 0.6], open),
            mix([0.35, 0.75, 0.6], [1, 0.05, 0.02], open),
            open,
          ),
        );
        q.handL.lerp(down, 1 - ramp(open, 0, 0.3));
        q.handPostureL = undefined;
      }
    } else {
      const sweep = ramp(u, through - 0.12, 0.8) - ramp(u, 0.9, 1);

      q = body({ at: [0, 0.5 + 0.33 * pass, -0.02], lean: 0.06 - 0.08 * sweep });
      const rest: Vec3 = [0.14, -1, 0.12];
      arms(
        q,
        mix(mix(rest, [0.15, 0, 1], sweep), mix([0.15, 0, 1], [0.16, 1, 0.02], sweep), sweep),
      );
    }
    const zL = lerp(FRONT - step, FRONT, t);
    const land = lungeFoot(1, zL);
    setFoot(q, 'L', {
      at: [land.at[0], land.at[1] + 0.1 * Math.sin(Math.PI * t), land.at[2]],
      toe: land.toe,
      knee: land.knee,
    });
    setFoot(q, 'R', lungeFoot(-1, FRONT - g));
    return q;
  });
  const u = (c * 2) % 1;
  showTurfTrack(ctx.eq, { scrollCycle: scroll(c, ground(u), step), scrollDir: -1 });
  const phase: Phase = spider
    ? u < through
      ? 0
      : u < 0.52
        ? 1
        : u < 0.86
          ? 2
          : 3
    : u < through - 0.1
      ? 0
      : u < 0.75
        ? 1
        : u < 0.9
          ? 2
          : 3;
  return out(ctx, p, phase, 0.65);
};

export const WALK = {
  walk_lift: walkingLift,
  walk_scoop: walkingScoop,
  walk_lunge: walkingLunge,
} satisfies Record<string, Motion>;
