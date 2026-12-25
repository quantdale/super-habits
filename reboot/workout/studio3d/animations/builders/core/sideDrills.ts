import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  ARM,
  breath,
  clamp,
  forearmOn,
  frame,
  handTo,
  leg,
  lerp,
  MAT,
  mix,
  palm,
  plant,
  reach,
  shoulderOf,
  trunk,
  vec,
  type CoreMove,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';
import {
  ELBOW_Y,
  FRONT,
  HALF_HIP,
  HALF_SHOE,
  KNEE_Y,
  legTo,
  PALM_Y,
  sideBody,
} from '@/reboot/workout/studio3d/animations/builders/core/sidePlanks';

/** Side bridges that are entered, opened or arched. Lying on the right side, head toward +Z. */

const ANKLE_Z = -0.76;

/** Free hand laid on the opposite shoulder. */
function handAcross(pose: RigPose) {
  const at = shoulderOf(pose, 'R').add(vec(0.115, 0.075, 0));
  handTo(pose, 'L', at, vec(0.9, 0.25, -0.35), 'flat');
  pose.handPalmNormalL = FRONT.clone();
  pose.handForwardL = vec(0, -1, 0.1);
}

function bottomForearm(pose: RigPose, supportZ: number) {
  forearmOn(pose, 'R', vec(shoulderOf(pose, 'R').x, ELBOW_Y, supportZ), FRONT);
}

/** Bent knees: the shins stay on the mat behind the body. Returns where the knees are. */
function kneeBridge(hips: number) {
  const { pose, supportZ } = sideBody({
    anchorY: KNEE_Y + 0.05,
    anchorZ: -0.42,
    length: 0.42,
    supportY: ELBOW_Y,
    reach: 0.274,
    hips,
  });
  bottomForearm(pose, supportZ);
  const hip = pose.pelvis.clone().addScaledVector(pose.pelvisRight!, HALF_HIP);
  const thigh = vec(0, KNEE_Y, -0.42).sub(hip);
  for (const side of ['L', 'R'] as const) leg(pose, side, thigh, vec(-1, 0, -0.1), vec(0, 0, -1));
  return pose;
}

const kneesHold: CoreMove = (ctx) => {
  ctx.eq.floorMat.visible = true;
  const pose = kneeBridge(breath(ctx.cycle01) * 0.8);
  handAcross(pose);
  return frame(ctx, pose, 0.72);
};

/** Lifts into the bridge first, then opens the top knee. */
const bridgeClam: CoreMove = (ctx) => {
  const { depth, eq } = ctx;
  eq.floorMat.visible = true;
  const lift = clamp(depth / 0.5, 0, 1);
  const open = clamp((depth - 0.45) / 0.55, 0, 1);
  const pose = kneeBridge(lerp(-0.34, 0.03, lift));
  handAcross(pose);
  const foot = pose.footL.clone();
  foot.y = MAT + 0.15;
  plant(pose, 'L', foot, mix(vec(0.2, 0.05, -1), vec(0.55, 0.85, -0.85), open), vec(0, 0, -1));
  return frame(ctx, pose, 0.5 + 0.5 * depth);
};

/** Long bridge with the top foot on the mat in front of the bottom one. */
function staggeredFeet(pose: RigPose) {
  legTo(pose, 'R', -0.06, MAT + HALF_SHOE, ANKLE_Z - 0.02);
  legTo(pose, 'L', 0.17, MAT + HALF_SHOE, ANKLE_Z + 0.02);
}

const staggered =
  (lifting: boolean): CoreMove =>
  (ctx) => {
    const { cycle01, depth, eq } = ctx;
    eq.floorMat.visible = true;
    const { pose, supportZ } = sideBody({
      anchorY: MAT + HALF_SHOE + 0.01,
      anchorZ: ANKLE_Z,
      supportY: ELBOW_Y,
      reach: 0.274,
      hips: lifting ? lerp(-0.24, 0.01, depth) : breath(cycle01) * 0.8,
    });
    bottomForearm(pose, supportZ);
    staggeredFeet(pose);
    if (lifting) {
      handTo(
        pose,
        'L',
        pose.pelvis.clone().add(vec(0.05, 0.155, 0.05)),
        vec(-0.35, 0.9, 0.1),
        'neutral',
      );
    } else handAcross(pose);
    return frame(ctx, pose, lifting ? 0.45 + 0.5 * depth : 0.84);
  };

/** Hips travel back and down behind a stiff spine, then thrust forward into the straight line. */
const hipHinge: CoreMove = (ctx) => {
  const { depth, eq } = ctx;
  eq.floorMat.visible = true;
  const { pose: line, supportZ } = sideBody({
    anchorY: MAT + HALF_SHOE + 0.01,
    anchorZ: ANKLE_Z,
    supportY: ELBOW_Y,
    reach: 0.274,
  });
  const top = line.ribcage.clone();
  const spine = top.clone().sub(line.pelvis).normalize();
  // Chest faces +X, so sitting back means the hips go toward -X.
  const tipped = spine
    .clone()
    .add(vec(0.85, 0.42, 0).multiplyScalar(depth))
    .normalize();
  const pose = trunk(top.clone().addScaledVector(tipped, -0.44), tipped, {
    neck: tipped,
    right: vec(0, -1, 0),
  });
  bottomForearm(pose, supportZ);
  const knee = vec(1, 0.05, 0.1);
  plant(pose, 'R', vec(-0.058, MAT + HALF_SHOE, ANKLE_Z), knee, vec(1, 0, -0.1));
  plant(pose, 'L', vec(-0.058, MAT + HALF_SHOE + 0.092, ANKLE_Z), knee, vec(1, 0, -0.1));
  if (depth < 0.02) {
    legTo(pose, 'R', 0, MAT + HALF_SHOE, ANKLE_Z);
    legTo(pose, 'L', 0, MAT + HALF_SHOE + 0.092, ANKLE_Z);
  }
  handAcross(pose);
  return frame(ctx, pose, 1 - 0.45 * depth);
};

/** From sitting on one hip up into an arch, the top arm sweeping over the ear. */
const sideBend: CoreMove = (ctx) => {
  const { depth, eq } = ctx;
  eq.floorMat.visible = true;
  const { pose, supportZ } = sideBody({
    anchorY: MAT + HALF_SHOE + 0.01,
    anchorZ: ANKLE_Z,
    supportY: PALM_Y,
    reach: ARM,
    hips: lerp(-0.4, 0.2, depth),
  });
  // Sitting: hips on the mat, closer to the feet, trunk upright over the arm.
  const seat = vec(0, MAT + 0.13, -0.3);
  const pelvis = mix(seat, pose.pelvis, depth);
  const shoulder = mix(vec(0, 0.545, 0.12), pose.ribcage, depth);
  const up = shoulder.clone().sub(pelvis).normalize();
  const arch = 0.34 * depth;
  const body = trunk(pelvis, up.clone().add(vec(0, arch * 0.5, 0)), {
    upper: up.clone().add(vec(0, -arch, 0)),
    neck: up.clone().add(vec(0, -arch * 1.4, 0)),
    right: vec(0, -1, 0.001),
  });
  const hand = shoulderOf(body, 'R');
  palm(
    body,
    'R',
    vec(hand.x, PALM_Y, lerp(hand.z + 0.05, supportZ, depth)),
    vec(-0.2, 0, -1),
    FRONT,
  );
  const flat = vec(1, 0, -0.15);
  const knee = vec(1, 0.25, 0.2);
  plant(body, 'R', vec(-0.1, MAT + HALF_SHOE, ANKLE_Z - 0.02), knee, flat);
  plant(body, 'L', vec(0.13, MAT + HALF_SHOE, ANKLE_Z + 0.02), knee, flat);
  reach(
    body,
    'L',
    mix(vec(0.25, -0.35, -0.9), vec(0.1, 0.75, 0.9), depth).add(
      vec(0.75, 0.4, 0).multiplyScalar(Math.sin(depth * Math.PI)),
    ),
  );
  body.elbowPoleL.set(0.3, 0.6, -0.5);
  return frame(ctx, body, 0.45 + 0.5 * depth);
};

export const SIDE_DRILLS = {
  knees_hold: kneesHold,
  bridge_clam: bridgeClam,
  staggered: staggered(false),
  staggered_lift: staggered(true),
  hip_hinge: hipHinge,
  bend: sideBend,
} satisfies Record<string, CoreMove>;

export type SideDrill = keyof typeof SIDE_DRILLS;
