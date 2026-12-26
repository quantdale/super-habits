import * as THREE from 'three';
import {
  applyBarGrip,
  applyThumbGrip,
  easeInOut,
  positionKettlebellAtHand,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  mountHeldEquipment,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { LowerSpec } from '@/reboot/workout/studio3d/animations/builders/lowerMotion';
import {
  lerp,
  onChest,
  onToes,
  placeBlocks,
  ramp,
  setFoot,
  setHand,
  setStance,
  signOf,
  trunkPose,
  v,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';

const SIDES = ['L', 'R'] as const;

/** Deadlift inside the hex bar that carries on into a shrug and a high-elbow pull. */
export function evalTrapBarHighPull(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  const d = ramp(t, [
    [0.02, 0],
    [0.34, 1],
    [0.46, 1],
    [0.66, 0],
  ]);
  const pull = ramp(t, [
    [0.58, 0],
    [0.74, 1],
    [0.8, 1],
    [0.98, 0],
  ]);
  const toes =
    0.42 *
    ramp(t, [
      [0.56, 0],
      [0.7, 1],
      [0.8, 1],
      [0.92, 0],
    ]);
  const pose = trunkPose(
    0.872 - 0.32 * d + 0.234 * Math.sin(toes) * 0.9,
    -0.01 - 0.21 * d + 0.03 * pull,
    0.03 + 0.72 * d - 0.05 * pull,
  );
  for (const side of SIDES) {
    const s = signOf(side);
    const foot = onToes(s * 0.15, 0.177, toes);
    setFoot(pose, side, foot.at, foot.toe, v(s * 0.12, 0.1, 1));
    pose[`shoulderLift${side}`] = 0.05 * pull;
    const shoulder = onChest(pose, s * 0.196, -0.022, 0);
    const hang = shoulder.y - 0.5;
    setHand(
      pose,
      side,
      v(s * 0.34, lerp(Math.max(0.292, hang), shoulder.y - 0.2, pull), lerp(0.03, 0.05, d)),
      v(s * 1, lerp(-0.3, 0.45, pull), lerp(-0.85, -0.3, pull)),
    );
  }
  mountHeldEquipment(eq, pose, 'trap_bar');
  const phaseIndex: Phase = t < 0.34 ? 0 : t < 0.47 ? 1 : t < 0.64 ? 2 : 3;
  return { pose, phaseIndex, contraction01: 1 - d, cycle01: t };
}

/** The bar runs front to back between the legs, one hand ahead of the body and one behind. */
export function evalJefferson(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = ctx;
  const riser = spec.platform ? 0.075 : 0;
  const pose = trunkPose(
    riser + lerp(0.836, riser ? 0.42 : 0.47, d),
    -0.015 - 0.16 * d,
    0.05 + (riser ? 1.0 : 0.92) * d,
  );
  for (const side of SIDES) {
    const s = signOf(side);
    setFoot(pose, side, v(s * 0.3, riser, 0), v(s * 0.75, 0, 0.75), v(s * 0.8, 0.12, 0.75));
  }
  if (riser) {
    placeBlocks(
      eq,
      [1, -1].map((s) => ({ x: s * 0.34, z: 0.04, top: riser, width: 0.34, depth: 0.4 })),
    );
  }
  const height = lerp(0.755 + riser, 0.212, d);
  setHand(pose, 'L', v(0.0, height, lerp(0.2, 0.34, d)), v(0.8, -0.2, 0.2));
  setHand(pose, 'R', v(0.0, height, lerp(riser ? -0.27 : -0.2, -0.06, d)), v(-0.98, -0.1, -0.35));
  clampPoseArms(pose);
  eq.barbell.visible = true;
  eq.barbell.rotation.y = Math.PI / 2;
  eq.barbell.position.set(0, (pose.handL.y + pose.handR.y) / 2, 0.02);
  for (const side of SIDES) {
    pose[`hand${side}`].x = 0;
    pose[`hand${side}`].y = eq.barbell.position.y;
  }
  applyThumbGrip(pose, v(0, 0, 1), v(0, 0, -1));
  return { pose, phaseIndex, contraction01: 1 - d, cycle01: ctx.cycle01 };
}

/** Each swing starts with the bell parked on the floor ahead and ends with it back there. */
export function evalDeadStopSwing(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  /** 1 reaching down to the parked bell. */
  const park = ramp(t, [
    [0.02, 1],
    [0.16, 0],
    [0.7, 0],
    [0.84, 1],
  ]);
  const fold = ramp(t, [
    [0.2, 1],
    [0.36, 0],
    [0.52, 0],
    [0.68, 1],
  ]);
  const angle = ramp(t, [
    [0.06, 0.2],
    [0.19, -0.55],
    [0.44, 1.46],
    [0.7, -0.45],
    [0.82, 0.2],
  ]);
  const pose = trunkPose(
    0.868 - 0.125 * fold - 0.17 * park,
    0.02 - 0.25 * fold - 0.02 * park,
    0.02 + 0.98 * fold + 0.2 * park,
  );
  setStance(pose, 0.24, 0.03, 0.25);
  const shoulder = onChest(pose, 0, -0.022, 0);
  const swung = shoulder.clone().add(v(0, -0.5 * Math.cos(angle), 0.5 * Math.sin(angle)));
  const floor = v(0, 0.21, 0.36);
  const grip = swung.lerp(floor, easeInOut(park));
  for (const side of SIDES) {
    const s = signOf(side);
    setHand(pose, side, grip.clone().add(v(s * 0.055, 0, 0)), v(s * 0.5, -0.5, 0.6));
  }
  clampPoseArms(pose);
  const held = pose.handL.clone().lerp(pose.handR, 0.5);
  // The bell hangs in line with the arms and stands upright on the floor.
  const up = shoulder
    .clone()
    .sub(held)
    .normalize()
    .lerp(v(0, 1, 0), park)
    .normalize();
  eq.kettlebell.visible = true;
  positionKettlebellAtHand(eq.kettlebell, held, up, v(0, -up.z, up.y));
  applyBarGrip(pose, 'pronated');
  const phaseIndex: Phase = t < 0.21 ? 0 : t < 0.38 ? 1 : t < 0.56 ? 2 : 3;
  return { pose, phaseIndex, contraction01: 1 - fold, cycle01: t };
}

/** One-leg hinge with the ball beside the knee, then tall on that leg with a scoop to a wall. */
export function evalHingeScoop(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  const wall = eq.use('studioWall').root;
  // Place the wall on the -X far side relative to the +X/+Z 3/4 camera so it never blocks view.
  wall.rotation.y = Math.PI / 2;
  const faceX = -1.35;
  wall.position.set(faceX + 0.395, 0, 0);
  const d = ramp(t, [
    [0, 0],
    [0.3, 1],
    [0.38, 1],
    [0.54, 0],
  ]);
  const turn = ramp(t, [
    [0, 0],
    [0.3, 0.35],
    [0.38, 0.35],
    [0.54, -1.1],
    [0.8, -1.0],
    [1, 0],
  ]);
  const pose = trunkPose(0.872 - 0.07 * d, -0.13 * d, 0.05 + 1.05 * d, 0.05);
  setFoot(pose, 'L', v(0.1, 0, 0), undefined, v(0.05, 0.1, 1));
  const swing = 0.05 + 1.1 * d;
  const behind = v(
    -0.07,
    pose.pelvis.y - 0.82 * Math.cos(swing),
    pose.pelvis.z - 0.82 * Math.sin(swing),
  );
  const raised = v(-0.08, pose.pelvis.y - 0.46, pose.pelvis.z + 0.32);
  const drive = ramp(t, [
    [0, 1],
    [0.18, 0],
    [0.38, 0],
    [0.56, 1],
  ]);
  setFoot(
    pose,
    'R',
    behind.lerp(raised, drive),
    v(0, lerp(-Math.sin(swing), -0.15, drive), lerp(Math.cos(swing) + 0.12, 1, drive)),
    v(0, lerp(-Math.sin(swing), 0.3, drive), lerp(Math.cos(swing), 1, drive)),
  );
  const yaw = new THREE.Quaternion().setFromAxisAngle(
    pose.ribcage.clone().sub(pose.pelvis).normalize(),
    turn,
  );
  pose.pelvisRight = pose.torsoRight.clone();
  pose.torsoRight.applyQuaternion(yaw);
  pose.torsoForward.applyQuaternion(yaw);
  pose.headForward = v(-0.8 * Math.max(0, -turn), -0.4 * d, 1).normalize();

  const low = onChest(pose, 0, -0.36, 0.26);
  low.lerp(v(0.28, 0.54, 0.26), d);
  const release = onChest(pose, 0, -0.08, 0.47);
  const out = ramp(t, [
    [0.38, 0],
    [0.55, 1],
    [0.8, 1],
    [1, 0],
  ]);
  const held = low.lerp(release, out);
  const across = pose.torsoRight.clone().negate();
  for (const side of SIDES) {
    const s = signOf(side);
    setHand(pose, side, held.clone().addScaledVector(across, s * 0.152), v(s * 0.95, -0.4, -0.1));
    pose[`handGripAxis${side}`] = v(0, 1, 0);
  }
  clampPoseArms(pose);
  const ball = eq.use('medicineBall').root;
  ball.position.copy(pose.handL).lerp(pose.handR, 0.5);
  const flight = (t - 0.56) / 0.23;
  if (flight > 0 && flight < 1) {
    const there = 1 - Math.abs(flight * 2 - 1);
    ball.position.lerp(v(faceX + 0.15, ball.position.y + 0.12, 0.12), there);
    ball.position.y += 0.14 * Math.sin(Math.PI * there);
  }
  const phaseIndex: Phase = t < 0.24 ? 0 : t < 0.39 ? 1 : t < 0.66 ? 2 : 3;
  return { pose, phaseIndex, contraction01: 1 - d, cycle01: t };
}
