import type * as THREE from 'three';
import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import { keyframes, positionBarBetween } from '@/reboot/workout/studio3d/poseHelpers';
import {
  ahead,
  alternate,
  bandFromTower,
  behind,
  BENCH_TOP,
  breath,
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
  straightLeg,
  trunk,
  vec,
  type CoreMove,
  type Phase,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';
import {
  arms,
  both,
  feetPlanted,
  handsAtTemples,
  legs,
  LIE_Y,
  lying,
  straightLegs,
} from '@/reboot/workout/studio3d/animations/builders/core/floor';

/** More moves on the back: props under or against the body, and longer or shorter levers. */

const VERTICAL = Math.PI / 2;
/** Top of a foam roller that lies on the mat, and the hip height of a body lying along it. */
const ROLLER = MAT + 0.15;

/** A foam roller long enough to carry the head and the tailbone. */
function rollerUnderSpine(eq: Parameters<CoreMove>[0]['eq']) {
  const { root } = eq.use('foamRoller');
  root.rotation.y = Math.PI / 2;
  root.scale.set(1.9, 1, 1);
  root.position.set(0, MAT + 0.075, -0.33);
}

// ---------------------------------------------------------------------------
// Dead bugs
// ---------------------------------------------------------------------------

type DeadBug = {
  /** What the leg does: goes long, taps the heel with the knee bent, or slides along the mat. */
  leg?: 'extend' | 'tap' | 'slide' | 'float';
  arms?: 'opposite' | 'up' | 'wall' | 'band' | 'dowel_chest' | 'dowel_thighs';
  under?: 'roller' | 'pad';
};

const deadBug =
  ({ leg: legMove = 'extend', arms: armMove = 'opposite', under }: DeadBug): CoreMove =>
  (ctx) => {
    const { cycle01, eq } = ctx;
    eq.floorMat.visible = true;
    const turns = alternate(cycle01);
    const down = { R: turns.a, L: turns.b };
    const active = Math.max(turns.a, turns.b);
    const y = under === 'roller' ? ROLLER + 0.092 : under === 'pad' ? LIE_Y + 0.045 : LIE_Y;
    const pose = lying(under === 'pad' ? -0.14 : 0, under === 'pad' ? -0.06 : 0.03, { y });
    if (under === 'roller') rollerUnderSpine(eq);
    if (under === 'pad') eq.use('balancePad').root.position.set(0, MAT, -0.02);

    both((side, s) => {
      const t = down[side];
      if (legMove === 'extend') {
        leg(pose, side, ahead(lerp(VERTICAL, 0.12, t)), ahead(lerp(0, 0.1, t)));
      } else if (legMove === 'tap') {
        const thigh = lerp(VERTICAL, 0.7, t);
        leg(pose, side, ahead(thigh), ahead(thigh - VERTICAL), vec(0, 0.6, 0.8));
      } else if (legMove === 'slide') {
        // The heel stays on the mat the whole way out.
        plant(
          pose,
          side,
          vec(s * 0.11, MAT, lerp(0.42, 0.79, t)),
          vec(s * 0.05, 1, 0.2),
          mix(vec(0, 0, 1), vec(0, 0.85, 0.5), t),
        );
      } else {
        // Feet rest on the floor beside the roller; one knee floats up to tabletop.
        const planted = vec(s * 0.15, MAT, 0.44);
        const tabletop = vec(s * 0.1, y + 0.38, 0.42);
        plant(
          pose,
          side,
          mix(planted, tabletop, t).add(vec(0, Math.sin(t * Math.PI) * 0.04, 0)),
          mix(vec(s * 0.05, 1, 0.3), vec(0, 1, -0.4), t),
          vec(0, 0.2 * t, 1),
        );
      }
    });

    if (armMove === 'opposite') {
      both((side, s) => {
        reach(pose, side, behind(lerp(VERTICAL, 0.16, down[side === 'L' ? 'R' : 'L'])));
        pose[`elbowPole${side}`].set(s, 0, 0);
      });
    } else if (armMove === 'wall') {
      const wall = eq.use('studioWall').root;
      wall.position.set(0, 0, -0.48);
      both((side, s) =>
        palm(
          pose,
          side,
          vec(s * 0.2, LIE_Y + 0.19, -0.868),
          vec(s * 0.7, 0.8, 0),
          vec(0, 1, 0),
          vec(0, 0, 1),
        ),
      );
    } else if (armMove === 'dowel_thighs') {
      // The bar lies across both thighs near the knees; straight arms push it away.
      const { root } = eq.use('mobilityDowel');
      both((side, s) =>
        handTo(pose, side, vec(s * 0.23, LIE_Y + 0.35, -0.093), vec(s, 0.3, -0.3), 'grip'),
      );
      positionBarBetween(root, pose.handR, pose.handL);
      root.scale.setScalar(0.72);
      both((side, s) => (pose[`handGripAxis${side}`] = vec(-s, 0, 0)));
    } else {
      arms(pose, vec(0, 1, armMove === 'band' ? 0.08 : 0), armMove === 'up' ? 0 : 0.03);
      if (armMove === 'band') {
        both((side) => (pose[`handPosture${side}`] = 'grip'));
        placeTower(eq, 'back', vec(0, 0, -0.45), 0.4);
        bandFromTower(eq, 1.0, pose.handL, pose.handR);
      }
      if (armMove === 'dowel_chest') {
        const { root } = eq.use('mobilityDowel');
        both((side, s) => {
          pose[`handPosture${side}`] = 'grip';
          pose[`handGripAxis${side}`] = vec(-s, 0, 0);
        });
        positionBarBetween(root, pose.handR, pose.handL);
        root.scale.setScalar(0.8);
      }
    }
    return frame(ctx, pose, 0.55 + 0.45 * active, turns.phase);
  };

/** Left knee and right hand squeeze a block; the right leg and left arm go long together. */
const blockCrush: CoreMove = (ctx) => {
  const { depth, eq } = ctx;
  eq.floorMat.visible = true;
  const pose = lying(0, 0.03);
  leg(pose, 'L', ahead(VERTICAL + 0.12), ahead(0));
  leg(pose, 'R', ahead(lerp(VERTICAL, 0.14, depth)), ahead(lerp(0, 0.12, depth)));
  const knee = vec(0.06, LIE_Y + 0.4, -0.05);
  const { root: block } = eq.use('yogaBlock');
  block.scale.setScalar(0.85);
  // Stands on its long edge between the front of the thigh and the palm.
  block.rotation.set(Math.PI / 2 - 0.12, 0, 0);
  block.position.set(0, knee.y - 0.03, knee.z - 0.195);
  palm(
    pose,
    'R',
    vec(-0.02, knee.y - 0.05, knee.z - 0.2),
    vec(-1, 0.1, 0),
    vec(0.3, 1, 0),
    vec(0, 0, -1),
  );
  reach(pose, 'L', behind(lerp(VERTICAL, 0.16, depth)));
  pose.elbowPoleL.set(1, 0, 0);
  return frame(ctx, pose, 0.5 + 0.5 * depth);
};

// ---------------------------------------------------------------------------
// Curls
// ---------------------------------------------------------------------------

/** Hands carry the head while the ribs curl up off a small soft ball. */
const ballCurl: CoreMove = (ctx) => {
  const { depth, eq } = ctx;
  eq.floorMat.visible = true;
  const pose = lying(0.36, lerp(-0.22, 0.62, depth));
  feetPlanted(pose, 0.46);
  const ball = showOddPart(eq, 'softBall');
  ball.scale.set(1.15, 0.75, 1.15);
  ball.position.set(0, MAT + 0.052, -0.4);
  handsAtTemples(pose);
  return frame(ctx, pose, 0.4 + 0.6 * depth);
};

const rollerCurl: CoreMove = (ctx) => {
  const { depth, eq } = ctx;
  eq.floorMat.visible = true;
  rollerUnderSpine(eq);
  const pose = lying(0.03 * depth, 0.03 + 0.62 * depth, { y: ROLLER + 0.092 });
  feetPlanted(pose, 0.44, 0.14);
  handsAtTemples(pose);
  return frame(ctx, pose, 0.4 + 0.6 * depth);
};

// ---------------------------------------------------------------------------
// Long, streamlined bodies
// ---------------------------------------------------------------------------

/** Arms overhead beside the ears, one hand on top of the other. */
function streamline(pose: ReturnType<typeof lying>, along: THREE.Vector3) {
  both((side, s) => {
    const at = pose.ribcage
      .clone()
      .addScaledVector(along.clone().normalize(), 0.53)
      .addScaledVector(pose.torsoForward, s * 0.014);
    handTo(pose, side, at, vec(s, 0, 0), 'flat');
    pose[`handPalmNormal${side}`] = pose.torsoForward.clone().multiplyScalar(-1);
    pose[`handForward${side}`] = along.clone().normalize();
  });
}

const point = (pose: ReturnType<typeof lying>, side: Side, angle: number, x = 0) => {
  const line = ahead(angle).add(vec(x, 0, 0));
  straightLeg(pose, side, line, line.clone().add(vec(0, 0.12, 0)));
};

/** Six small kicks from the hips per loop of three beats. */
const streamlineFlutter: CoreMove = (ctx) => {
  const { cycle01, eq } = ctx;
  eq.floorMat.visible = true;
  const pose = lying(0.02, 0.06);
  const kick = Math.sin(cycle01 * Math.PI * 4) * 0.13;
  both((side, s) => point(pose, side, 0.25 + kick * s));
  streamline(pose, behind(0.1));
  return frame(ctx, pose, 0.82, Math.min(3, Math.floor(cycle01 * 4)) as Phase);
};

const hollow =
  (kind: 'band' | 'pad' | 'streamline'): CoreMove =>
  (ctx) => {
    const { cycle01, eq } = ctx;
    eq.floorMat.visible = true;
    const still = breath(cycle01) * 2;
    const padded = kind === 'pad';
    const pose = lying(padded ? 0.1 : 0.02, (padded ? 0.62 : 0.4) + still, {
      y: LIE_Y + (padded ? 0.045 : 0),
    });
    both((side) => point(pose, side, padded ? 0.72 : 0.22));
    if (padded) {
      eq.use('balancePad').root.position.set(0, MAT, -0.02);
      arms(pose, ahead(0.3), -0.12);
    } else if (kind === 'streamline') {
      streamline(pose, behind(0.46));
    } else {
      // Straight arms have pulled the band from overhead to the front of the thighs.
      arms(pose, ahead(0.42), 0.02);
      both((side) => (pose[`handPosture${side}`] = 'grip'));
      placeTower(eq, 'back', vec(0, 0, -0.45), 0.45);
      bandFromTower(eq, 0.95, pose.handL, pose.handR);
    }
    return frame(ctx, pose, 0.88);
  };

const snapVUp: CoreMove = (ctx) => {
  const { depth, eq } = ctx;
  eq.floorMat.visible = true;
  const pose = lying(lerp(0.02, 0.95, depth), lerp(0.24, 1.16, depth));
  both((side) => point(pose, side, lerp(0.14, 1.12, depth)));
  streamline(pose, behind(lerp(0.3, 2.35, depth)));
  return frame(ctx, pose, 0.5 + 0.5 * depth);
};

// ---------------------------------------------------------------------------
// Dragon flags on the bench
// ---------------------------------------------------------------------------

type DragonLegs = 'straddle' | 'tuck' | 'open_tuck' | 'opening_straddle';

const dragon =
  (kind: DragonLegs, hold?: number): CoreMove =>
  (ctx) => {
    const { cycle01, depth, eq } = ctx;
    eq.flatBench.visible = true;
    const low = kind === 'open_tuck' ? 0.34 : 0.22;
    const angle = hold === undefined ? lerp(1.2, low, depth) : hold + breath(cycle01) * 2;
    const line = behind(-angle);
    const ribs = vec(0, BENCH_TOP + 0.098, -0.3);
    const pose = trunk(ribs.clone().addScaledVector(line, -0.44), line, { neck: behind(-0.02) });
    both((side, s) => {
      handTo(pose, side, vec(s * 0.155, BENCH_TOP - 0.02, -0.57), vec(s * 0.6, 0.9, -0.1), 'grip');
      pose[`handGripAxis${side}`] = vec(0, 0, s);
    });
    if (kind === 'tuck') {
      legs(pose, ahead(angle + 1.75), ahead(angle - 0.75));
    } else if (kind === 'open_tuck') {
      // Thighs in line with the trunk, heels folded under.
      legs(pose, ahead(angle), ahead(angle - 1.5));
    } else {
      const wide =
        kind === 'straddle'
          ? 1
          : keyframes(cycle01, [
              [0, 0],
              [0.13, 1],
              [0.9, 1],
              [1, 0],
            ]);
      straightLegs(pose, angle, 0.72 * wide);
    }
    return frame(ctx, pose, hold === undefined ? 0.65 + 0.35 * depth : 0.9);
  };

// ---------------------------------------------------------------------------

export const FLOOR_DRILLS = {
  deadbug_opposite: deadBug({}),
  deadbug_heel_tap: deadBug({ leg: 'tap', arms: 'up' }),
  deadbug_heel_slide: deadBug({ leg: 'slide' }),
  deadbug_wall: deadBug({ arms: 'wall' }),
  deadbug_band_over_chest: deadBug({ arms: 'band' }),
  deadbug_dowel_chest: deadBug({ arms: 'dowel_chest' }),
  deadbug_dowel_thighs: deadBug({ arms: 'dowel_thighs' }),
  deadbug_roller: deadBug({ leg: 'float', under: 'roller' }),
  deadbug_pad: deadBug({ under: 'pad' }),
  deadbug_block: blockCrush,
  curl_ball: ballCurl,
  curl_roller: rollerCurl,
  flutter_streamline: streamlineFlutter,
  hollow_band: hollow('band'),
  hollow_pad: hollow('pad'),
  hollow_streamline: hollow('streamline'),
  vup_streamline: snapVUp,
  dragon_straddle: dragon('straddle'),
  dragon_straddle_hold: dragon('straddle', 0.62),
  dragon_straddle_negative: dragon('opening_straddle'),
  dragon_tuck_hold: dragon('tuck', 0.78),
  dragon_open_tuck: dragon('open_tuck'),
} satisfies Record<string, CoreMove>;

export type FloorDrill = keyof typeof FLOOR_DRILLS;
