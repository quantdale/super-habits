import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import {
  applyBarGrip,
  applyThumbGrip,
  positionBandBetween,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  ahead,
  alternate,
  ARM,
  bandFromTower,
  behind,
  clamp,
  frame,
  handTo,
  leg,
  lerp,
  MAT,
  mix,
  palm,
  placeTower,
  plant,
  reach,
  shoulderOf,
  SIDES,
  sideToSide,
  sign,
  trunk,
  vec,
  type CoreMove,
  type Phase,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';
import {
  armSpan,
  kneelingRollout,
  standingRollout,
} from '@/reboot/workout/studio3d/animations/builders/core/rolls';

const both = (action: (side: Side, s: number) => void) =>
  SIDES.forEach((side) => action(side, sign(side)));

// ---------------------------------------------------------------------------
// Ab wheel
// ---------------------------------------------------------------------------

const WHEEL = 0.094;
/** Slope of the ramp in radians, and where its foot is. */
const RAMP = { slope: 0.21, foot: -0.02 };

type Rollout = {
  standing?: boolean;
  /** Share of the full reach. */
  range?: number;
  wall?: boolean;
  ramp?: boolean;
  /** Rounds the upper back and tucks the tail. */
  hollow?: number;
};

const abWheel =
  ({ standing, range = 1, wall, ramp, hollow = 0 }: Rollout): CoreMove =>
  (ctx) => {
    const { depth, eq } = ctx;
    eq.floorMat.visible = true;
    const place = (out: number) => {
      const pose = standing ? standingRollout(out, 0) : kneelingRollout(out, 0, hollow).pose;
      const s = shoulderOf(pose, 'L');
      let y = MAT + WHEEL;
      let z = s.z;
      for (let i = 0; i < 6; i++) {
        z = s.z + armSpan(s.y, y, ARM - 0.005);
        if (!ramp) break;
        y = MAT + Math.max(0, z - RAMP.foot) * Math.tan(RAMP.slope) + WHEEL / Math.cos(RAMP.slope);
      }
      return { pose, y, z };
    };
    const { pose, y, z } = place(depth * range);
    const { root, wheel } = eq.use('abWheel');
    root.position.set(0, y, z);
    wheel.rotation.x = z / 0.092;
    both((side, s) => handTo(pose, side, vec(s * 0.12, y, z), vec(s, 0.2, -0.3), 'grip'));
    applyBarGrip(pose, 'pronated');
    if (ramp) showOddPart(eq, 'ramp').position.set(0, MAT - 0.012, RAMP.foot);
    if (wall) {
      // The wheel just touches the baseboard at the end of the roll.
      const { root: board } = eq.use('studioWall');
      board.rotation.y = Math.PI;
      board.position.set(0, 0, place(range).z + 0.094 - 0.385);
    }
    return frame(ctx, pose, 0.4 + 0.6 * depth);
  };

// ---------------------------------------------------------------------------
// Bird dogs
// ---------------------------------------------------------------------------

type BirdDog = {
  /** Trades sides every rep instead of working one diagonal. */
  alternating?: boolean;
  dowel?: boolean;
  pad?: boolean;
  /** Hand and knee stay just off the mat between reps. */
  sweep?: boolean;
  band?: boolean;
};

const birdDog =
  ({ alternating, dowel, pad, sweep, band }: BirdDog): CoreMove =>
  (ctx) => {
    const { cycle01, depth, eq } = ctx;
    eq.floorMat.visible = true;
    const turns = alternate(cycle01);
    // `R` names the working arm; the left leg goes with it.
    const out = { R: alternating ? turns.a : depth, L: alternating ? turns.b : 0 };
    const lift = pad ? 0.05 : 0;
    const hipZ = -0.2;
    const pose = trunk(vec(0, MAT + 0.482 + lift, hipZ), ahead(0.06 - lift), {
      neck: ahead(0.06),
      gaze: vec(0, -1, 0.3),
    });
    const down = (angle: number) => vec(0, -Math.cos(angle), -Math.sin(angle));
    both((side, s) => {
      const legOut = out[side === 'L' ? 'R' : 'L'];
      const kneeUp = sweep && side === 'L' ? 0.16 : 0;
      const toes = vec(s * 0.1, MAT + 0.06 + lift * 0.4, hipZ - 0.47);
      const toeLine = vec(0, -0.3, -0.95);
      plant(pose, side, toes, vec(0, -1, 0.35), toeLine);
      if (legOut > 0 && !kneeUp) {
        // Leaves the mat from exactly where it was kneeling.
        const { hip, knee, ankle } = solveRig(pose)[side];
        const thigh = knee.clone().sub(hip).normalize();
        const shin = ankle.clone().sub(knee).normalize();
        const point = mix(toeLine, vec(0, -0.9, -0.4), legOut);
        leg(pose, side, mix(thigh, down(1.57), legOut), mix(shin, down(1.6), legOut), point);
      } else if (kneeUp) {
        leg(
          pose,
          side,
          down(lerp(0.02 - kneeUp, 1.57, legOut)),
          down(lerp(1.5, 1.6, legOut)),
          vec(0, lerp(-0.4, -0.9, legOut), -0.4),
        );
      }
      const armOut = out[side];
      const shoulder = shoulderOf(pose, side);
      if (armOut <= 0 && !(sweep && side === 'R')) {
        palm(pose, side, vec(s * 0.19, MAT + 0.006, shoulder.z + 0.01));
        return;
      }
      reach(pose, side, ahead(0.08));
      const start = vec(s * 0.19, MAT + (sweep ? 0.1 : 0.006), shoulder.z + (sweep ? -0.05 : 0.01));
      const at = mix(start, pose[`hand${side}`], armOut);
      handTo(
        pose,
        side,
        at,
        mix(vec(s * 0.3, 0.1, -0.95), vec(s * 0.6, 0.1, -0.8), armOut),
        'fist',
      );
    });

    if (pad) {
      // Both knees share the pad; the hands stay on the mat.
      eq.use('balancePad').root.position.set(0, MAT, hipZ - 0.05);
    }
    if (dowel) {
      const { root } = eq.use('mobilityDowel');
      root.scale.setScalar(0.62);
      root.rotation.y = Math.PI / 2;
      root.rotation.z = 0.05;
      root.position.copy(pose.spineMid!).add(vec(0, 0.112, 0.0));
    }
    if (band) {
      // From under the planted left palm to the arch of the working foot.
      const sole = pose.footL.clone().add(vec(0, 0.01, 0));
      positionBandBetween(eq.use('resistanceBand'), [
        pose.handL.clone().add(vec(0, 0.006, -0.03)),
        pose.pelvis.clone().add(vec(0.2, lerp(-0.42, -0.24, depth), 0.02)),
        sole,
      ]);
    }
    const effort = 0.5 + 0.5 * Math.max(out.L, out.R);
    return frame(ctx, pose, effort, alternating ? turns.phase : ctx.phaseIndex);
  };

// ---------------------------------------------------------------------------
// Sitting twists
// ---------------------------------------------------------------------------

type Seat = 'hover' | 'heels' | 'straddle' | 'bent';

function seated(twist: number, seat: Seat, lean = 0.86, side = 0): RigPose {
  const tall = seat === 'straddle';
  const up = behind(tall ? 1.35 : lean);
  const pose = trunk(vec(0, MAT + 0.1, -0.22), up.clone().add(vec(side * 0.08, 0, 0)), {
    upper: behind(tall ? 1.42 : lean + 0.12).add(vec(side * 0.22, 0, 0)),
    neck: behind(tall ? 1.5 : lean + 0.4).add(vec(side * 0.15, 0, 0)),
    twist,
  });
  both((which, s) => {
    if (seat === 'straddle') {
      const line = vec(s * 0.62, -0.05, 0.78);
      leg(pose, which, line, line, vec(s * 0.15, 0.95, 0.25));
    } else if (seat === 'heels') {
      // Heels dug in, toes pulled up.
      plant(pose, which, vec(s * 0.13, MAT + 0.02, 0.4), vec(s * 0.05, 1, 0.3), vec(0, 0.62, 0.78));
    } else if (seat === 'bent') {
      plant(pose, which, vec(s * 0.1, MAT, 0.36), vec(0, 1, 0.3));
    } else {
      leg(pose, which, ahead(0.78).add(vec(s * 0.02, 0, 0)), ahead(-0.1), vec(0, 0.55, 0.85));
    }
  });
  return pose;
}

/** Flat palms on both sides of a ball. */
function holdBall(ctx: Parameters<CoreMove>[0], pose: RigPose, at: ReturnType<typeof vec>) {
  ctx.eq.use('medicineBall').root.position.copy(at);
  const out = pose.torsoRight;
  both((side, s) => {
    const hand = at.clone().addScaledVector(out, -s * 0.145);
    handTo(
      pose,
      side,
      hand,
      out
        .clone()
        .multiplyScalar(-s)
        .add(vec(0, -0.6, 0)),
      'flat',
    );
    pose[`handPalmNormal${side}`] = out.clone().multiplyScalar(-s);
    pose[`handForward${side}`] = at.clone().sub(pose.ribcage).normalize();
  });
}

/** An infinity loop from hip to hip, crossing over the thighs in the middle. */
const figureEight =
  (seat: Seat): CoreMove =>
  (ctx) => {
    ctx.eq.floorMat.visible = true;
    const angle = ctx.cycle01 * Math.PI * 2;
    const x = Math.sin(angle);
    const pose = seated(x * 0.8, seat);
    const low = x ** 4;
    const at = vec(x * 0.38, 0.56 - 0.25 * low, -0.07 - 0.13 * low + 0.05 * Math.sin(angle * 2));
    holdBall(ctx, pose, at);
    const phase = Math.min(3, Math.floor(ctx.cycle01 * 4)) as Phase;
    return frame(ctx, pose, 0.6 + 0.35 * Math.abs(x), phase);
  };

/** Reaches forward beside one knee, draws the ball back past the hip, then crosses over. */
const kayak: CoreMove = (ctx) => {
  ctx.eq.floorMat.visible = true;
  const c = ctx.cycle01;
  const half = (c * 2) % 1;
  // The first stroke is on the figure's left.
  const s = c < 0.5 ? 1 : -1;
  const path = [
    vec(0.23, 0.57, 0),
    vec(0.37, 0.42, 0.04),
    vec(0.36, 0.26, -0.14),
    vec(0.29, 0.44, -0.12),
    vec(0, 0.62, -0.02),
  ];
  const stops = [0, 0.22, 0.52, 0.7, 0.86, 1];
  const point = (i: number) => {
    const p = i < 5 ? path[i].clone() : path[0].clone().setX(-0.23);
    return p.setX(p.x * s);
  };
  let i = 0;
  while (i < 4 && half > stops[i + 1]) i++;
  const t = clamp((half - stops[i]) / (stops[i + 1] - stops[i]), 0, 1);
  const at = point(i).lerp(point(i + 1), t * t * (3 - 2 * t));
  const pose = seated(clamp(at.x / 0.3, -1, 1) * 0.85, 'heels');
  holdBall(ctx, pose, at);
  const phase = Math.min(3, Math.floor(half * 2) + (c < 0.5 ? 0 : 2)) as Phase;
  return frame(ctx, pose, 0.6 + 0.35 * Math.abs(at.x) * 2.5, phase);
};

/** Lifts the ball over the head and brings it down hard outside each hip in turn. */
const straddleSlam: CoreMove = (ctx) => {
  ctx.eq.floorMat.visible = true;
  const { swing: toRight, phase } = sideToSide(ctx.cycle01);
  const swing = -toRight;
  const across = clamp(swing, -1, 1);
  const over = 1 - across * across;
  const pose = seated(across * 0.7, 'straddle', 0, across);
  const top = pose.ribcage.clone().add(vec(across * 0.1, 0.52, 0.13));
  const beside = vec(across * 0.4, MAT + 0.15, -0.02);
  const at = beside.lerp(top, over ** 0.75);
  at.x += Math.sign(across) * Math.sin(over * Math.PI) * 0.1;
  holdBall(ctx, pose, at);
  return frame(ctx, pose, 0.5 + 0.5 * Math.abs(across), phase);
};

/** Leans back side-on to a band and turns the ribs and long arms away from it. */
const bandTwist: CoreMove = (ctx) => {
  const { depth, eq } = ctx;
  eq.floorMat.visible = true;
  const yaw = lerp(-0.45, 0.95, depth);
  const pose = seated(yaw * 0.85, 'bent');
  const middle = shoulderOf(pose, 'L').lerp(shoulderOf(pose, 'R'), 0.5);
  const at = middle.add(vec(Math.sin(yaw), 0.05, Math.cos(yaw)).multiplyScalar(0.47));
  both((side, s) => {
    const right = pose.torsoRight;
    const elbow = right
      .clone()
      .multiplyScalar(-s * 0.6)
      .add(vec(0, -0.7, 0));
    handTo(pose, side, at.clone().addScaledVector(right, -s * 0.03), elbow, 'grip');
  });
  applyThumbGrip(pose, vec(0, 1, 0), vec(0, 1, 0));
  placeTower(eq, 'right', vec(-0.35, 0, 0), 0.2 + 0.3 * depth);
  bandFromTower(eq, 0.4, at);
  return frame(ctx, pose, 0.45 + 0.55 * depth);
};

export const ROLLOUT_DRILLS = {
  kneel_wall: abWheel({ range: 0.62, wall: true }),
  kneel_ramp: abWheel({ range: 0.9, ramp: true }),
  kneel: abWheel({}),
  kneel_hollow: abWheel({ range: 0.72, hollow: 0.2 }),
  standing_wall: abWheel({ standing: true, range: 0.78, wall: true }),
} satisfies Record<string, CoreMove>;

export const QUAD_DRILLS = {
  extend: birdDog({}),
  sweep: birdDog({ sweep: true }),
  band_foot: birdDog({ band: true }),
  alternating: birdDog({ alternating: true }),
  alternating_dowel: birdDog({ alternating: true, dowel: true }),
  alternating_pad: birdDog({ alternating: true, pad: true }),
} satisfies Record<string, CoreMove>;

export const TWIST_DRILLS = {
  band: bandTwist,
  straddle_slam: straddleSlam,
  eight_hover: figureEight('hover'),
  eight_heels: figureEight('heels'),
  kayak,
} satisfies Record<string, CoreMove>;

export type RolloutDrill = keyof typeof ROLLOUT_DRILLS;
export type QuadDrill = keyof typeof QUAD_DRILLS;
export type TwistDrill = keyof typeof TWIST_DRILLS;
