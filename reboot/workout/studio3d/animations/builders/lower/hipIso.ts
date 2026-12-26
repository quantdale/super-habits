import * as THREE from 'three';
import {
  easeInOut,
  positionCableStrands,
  toTowerLocal,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import { clampPoseArms, showTurfTrack } from '@/reboot/workout/studio3d/animations/builders/common';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { LowerSpec } from '@/reboot/workout/studio3d/animations/builders/lowerMotion';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import { holdSupport } from '@/reboot/workout/studio3d/animations/builders/lower/extraLoads';
import { applyLoad, hangArms } from '@/reboot/workout/studio3d/animations/builders/lower/loads';
import {
  bandAroundAnkles,
  bandAroundForefeet,
  bandAroundKnees,
  bandThrough,
  clamp,
  dir,
  lerp,
  palmOn,
  setFoot,
  setHand,
  signOf,
  trunkPose,
  v,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';

const SIDES = ['L', 'R'] as const;
const KNEE_AHEAD = v(0, 0.1, 1);
/** Hip to sole for a leg with a hint of bend. */
const LEG = 0.872;

/** Moves the whole figure sideways, so an anchor or a tower can stand next to it. */
function shiftX(pose: RigPose, x: number) {
  const points = [pose.pelvis, pose.ribcage, pose.head, pose.handL, pose.handR];
  for (const point of [...points, pose.footL, pose.footR]) point.x += x;
}

/** Fastens the ankle cuff round the right shin and runs the cable to it from `pulley`. */
export function cuffRightAnkle(eq: EquipmentSet, pose: RigPose, pulley: THREE.Vector3) {
  const { ankle, knee } = solveRig(pose).R;
  const shin = knee.clone().sub(ankle).normalize();
  const cuff = ankle.clone().addScaledVector(shin, 0.075);
  const pull = pulley.clone().sub(cuff);
  const front = pull.addScaledVector(shin, -pull.dot(shin)).normalize();
  eq.cableCuff.visible = true;
  eq.cableTower.updateMatrixWorld(true);
  eq.cableCuff.position.copy(toTowerLocal(eq, cuff));
  const towerTurn = eq.cableTower.quaternion.clone().invert();
  eq.cableCuff.quaternion
    .setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(shin, front), shin, front),
    )
    .premultiply(towerTurn);
  const ring = cuff.addScaledVector(front, 0.08);
  positionCableStrands(eq.cableStrands, [toTowerLocal(eq, pulley), toTowerLocal(eq, ring)]);
}

/** Tall on the left leg while the straight right leg swings in the frontal plane. */
function sideSwing(angle: number, ahead: number, lean = 0.03): RigPose {
  const pose = trunkPose(0.87, 0, lean, 0.055);
  setFoot(pose, 'L', v(0.12, 0, 0.02), undefined, KNEE_AHEAD);
  const hip = v(pose.pelvis.x - 0.098, 0.865, 0);
  setFoot(
    pose,
    'R',
    hip.add(v(-Math.sin(angle), -Math.cos(angle), 0).multiplyScalar(LEG - 0.02)).setZ(ahead),
    v(-0.05, 0, 1),
    KNEE_AHEAD,
  );
  return pose;
}

const onHip = (pose: RigPose, side: 'L' | 'R') => {
  const s = signOf(side);
  setHand(pose, side, pose.pelvis.clone().add(v(s * 0.19, 0.07, 0.05)), v(s, 0.05, -0.55));
  pose[`handPosture${side}`] = 'fist';
};

export function evalStandingAbduction(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const lift = 1 - ctx.depth;
  if (spec.load !== 'cable_rope') {
    const pose = sideSwing(0.09 + 0.5 * lift, 0.02);
    if (spec.support && spec.unbanded) holdSupport(eq, pose, spec.support);
    else {
      applyLoad(eq, pose, 'hands_on_hips');
      // One hand on a chair next to the standing leg.
      if (spec.support) holdSupport(eq, pose, spec.support, { one: 'L', x: 0.5, z: 0.12 });
    }
    if (!spec.unbanded) bandAroundAnkles(eq, pose, spec.support ? 0.24 : 0.16);
    return { pose, phaseIndex: ctx.phaseIndex, contraction01: lift, cycle01: ctx.cycle01 };
  }
  // The tower stands on the figure's left and the cuffed right leg starts across the midline.
  const across = clamp(1 - lift * 2.2, 0, 1);
  const pose = sideSwing(lerp(-0.2, 0.56, lift), 0.13 + 0.03 * across);
  shiftX(pose, 0.36);
  onHip(pose, 'R');
  setHand(pose, 'L', v(0.98, 1.14, -0.18), v(0.4, -0.8, -0.3));
  pose.handGripAxisL = v(0, -1, 0);
  clampPoseArms(pose);
  eq.cableTower.visible = true;
  eq.cableTower.rotation.y = Math.PI / 2;
  eq.cableTower.position.z = 0.14;
  eq.cableStack.position.y = 0.5 + 0.3 * lift;
  cuffRightAnkle(eq, pose, v(0.98, 0.2, 0.14));
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: lift, cycle01: ctx.cycle01 };
}

/** Right leg pulls from out at the side to across the front of the stance shin. */
export function evalStandingAdduction(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const pull = 1 - ctx.depth;
  const across = clamp(pull * 1.7 - 0.7, 0, 1);
  const pose = sideSwing(lerp(0.52, -0.27, pull), 0.02 + 0.15 * across);
  shiftX(pose, 0.22);
  applyLoad(eq, pose, 'hands_on_hips');
  eq.pullupRig.visible = true;
  eq.pullupRig.position.x = -1.62;
  const { ankle, knee } = solveRig(pose).R;
  const loop = ankle.lerp(knee, 0.12);
  const post = v(-0.95, 0.16, 0);
  bandThrough(eq, [
    post.clone().add(v(0, 0, 0.03)),
    loop.clone().add(v(0.055, 0, 0.055)),
    loop.clone().add(v(0.055, 0, -0.055)),
    post.clone().add(v(0, 0, -0.03)),
  ]);
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: pull, cycle01: ctx.cycle01 };
}

/** Hip extension on one leg: long leg against an ankle band, or bent knee against a cable. */
export function evalKickback(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const kick = 1 - ctx.depth;
  const cable = spec.load === 'cable_rope';
  const z = cable ? 0.42 : 0;
  const pose = trunkPose(0.862, z, cable ? 0.34 : spec.support ? 0.07 : 0.2, 0.05);
  setFoot(pose, 'L', v(0.12, 0, z + 0.02), undefined, KNEE_AHEAD);
  const hip = pose.pelvis.clone().add(v(-0.1, -0.02, 0));
  if (cable) {
    const thigh = lerp(-0.12, 0.62, kick);
    const shin = thigh + 0.92;
    const knee = hip.clone().add(v(-0.03 * kick, -0.42 * Math.cos(thigh), -0.42 * Math.sin(thigh)));
    const sole = knee.add(v(0, -0.455 * Math.cos(shin), -0.455 * Math.sin(shin)));
    setFoot(
      pose,
      'R',
      sole,
      v(0, -Math.sin(shin) * 0.8, Math.cos(shin) + 0.1),
      v(0, -Math.sin(thigh), Math.cos(thigh)),
    );
    setHand(pose, 'L', v(0.34, 1.15, 1.05), v(0.5, -0.8, 0));
    setHand(pose, 'R', v(-0.34, 1.15, 1.05), v(-0.5, -0.8, 0));
    pose.handGripAxisL = v(0, -1, 0);
    pose.handGripAxisR = v(0, 1, 0);
    clampPoseArms(pose);
    eq.cableTower.visible = true;
    eq.cableStack.position.y = 0.52 + 0.3 * kick;
    cuffRightAnkle(eq, pose, v(0, 0.2, 0.98));
  } else {
    const swing = lerp(0.04, 0.58, kick);
    setFoot(
      pose,
      'R',
      hip.add(v(-0.1 * kick, -Math.cos(swing) * 0.84, -Math.sin(swing) * 0.84)),
      v(-0.1, -Math.sin(swing) * 0.75, Math.cos(swing)),
      KNEE_AHEAD,
    );
    if (spec.support) holdSupport(eq, pose, spec.support);
    else applyLoad(eq, pose, 'hands_on_hips');
    if (!spec.unbanded) bandAroundAnkles(eq, pose, spec.support ? 0.24 : 0.16);
  }
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: kick, cycle01: ctx.cycle01 };
}

/**
 * On the right side facing +X with the head toward +Z. Abduction lifts the top (left) leg; the
 * adductor version steps it across in front and lifts the bottom leg with a dumbbell on it.
 */
export function evalSideLying(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  eq.floorMat.visible = true;
  const lift = spec.isHold ? 1 + 0.01 * Math.sin(ctx.cycle01 * Math.PI * 2) : 1 - ctx.depth;
  const adductor = spec.posture === 'side_lying_adduction';
  const pose = trunkPose(0, 0, 0);
  pose.pelvis.set(0, 0.145, 0.04);
  pose.ribcage.set(0, 0.255, 0.466);
  pose.head.set(0.01, 0.335, 0.655);
  pose.torsoForward.set(1, 0, 0);
  pose.torsoRight.set(0, -0.968, 0.25).normalize();
  pose.headForward = v(1, 0, 0);
  // Lower hand props the head from a bent elbow, upper hand steadies on the floor in front.
  setHand(pose, 'R', v(0.05, 0.25, 0.74), v(0.35, -1, 0.35));
  pose.handPostureR = 'neutral';
  palmOn(pose, 'L', v(0.27, 0.035, 0.36), v(0.4, 0, 1), v(0, 1, 0), v(0.7, 0.5, 0));

  const hip = (up: 1 | -1) => pose.pelvis.clone().add(v(0, up * 0.09, up * -0.02));
  const legTo = (from: THREE.Vector3, angle: number, back: number) =>
    from.add(v(back, Math.sin(angle), -Math.cos(angle)).normalize().multiplyScalar(0.85));
  if (adductor) {
    if (spec.stagger) {
      // Top knee rests on the floor in front instead of the foot stepping over.
      setFoot(pose, 'L', v(0.3, 0.075, -0.47), v(0.35, -0.2, -0.9), v(1, -0.25, 0.1));
    } else setFoot(pose, 'L', v(0.3, 0.004, -0.2), v(0.7, 0, -0.45), v(0.5, 0.85, 0.1));
    const angle = 0.05 + 0.42 * lift;
    setFoot(pose, 'R', legTo(hip(-1), angle, -0.04), v(1, 0, 0), v(1, 0, 0));
    if (spec.unbanded) {
      const held: Phase = spec.isHold ? (spec.holdPhase ?? 2) : ctx.phaseIndex;
      return { pose, phaseIndex: held, contraction01: lift, cycle01: ctx.cycle01 };
    }
    const { knee, ankle } = solveRig(pose).R;
    // The handle lies across the shin with one head on either side of it.
    eq.dumbbellL.visible = true;
    eq.dumbbellL.position
      .copy(knee)
      .lerp(ankle, 0.45)
      .add(v(0, 0.065, 0));
    return { pose, phaseIndex: ctx.phaseIndex, contraction01: lift, cycle01: ctx.cycle01 };
  }
  setFoot(pose, 'R', legTo(hip(-1), 0.02, 0.04), v(1, 0, 0), v(1, 0, 0));
  const angle = (spec.kneeBand ? 0.1 : 0.06) + (spec.kneeBand ? 0.48 : 0.6) * lift;
  setFoot(pose, 'L', legTo(hip(1), angle, -0.09), v(1, -0.12, 0), v(1, 0, 0));
  if (spec.kneeBand) {
    const rig = solveRig(pose);
    const [top, low] = [rig.L, rig.R].map((leg) => leg.ankle.clone().lerp(leg.knee, 0.12));
    bandThrough(eq, [
      low.clone().add(v(0.052, -0.02, 0)),
      top.clone().add(v(0.052, 0.045, 0)),
      top.clone().add(v(-0.052, 0.045, 0)),
      low.clone().add(v(-0.052, -0.02, 0)),
    ]);
  }
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: lift, cycle01: ctx.cycle01 };
}

const during = (t: number, from: number, to: number) => easeInOut((t - from) / (to - from));

/** Slides the turf markings so planted feet stay still on it. One marking per loop of travel. */
function scrollTurf(eq: EquipmentSet, travelled: number, spacing: number, lateral: boolean) {
  const turf = showTurfTrack(eq, { lateral });
  const span = turf.stripes.length * spacing;
  turf.stripes.forEach((stripe, i) => {
    const at = (((i * spacing - travelled) % span) + span) % span;
    stripe.position.set(0, 0.0035, at - span / 2);
  });
}

/** Banded walks in a quarter squat. Two steps per loop, never letting the feet come together. */
export function evalBandWalk(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  const way = spec.walk ?? 'lateral';
  const crossed = spec.load === 'band_anchor';
  let phaseIndex: Phase;
  let pose: RigPose;

  if (way === 'lateral') {
    const pace = 0.3;
    const [lead, trail] = [during(t, 0.02, 0.38), during(t, 0.52, 0.9)];
    const middle = 0.15 * (lead + trail);
    const spread = 0.2 + 0.15 * (lead - trail);
    const low = (crossed ? 0.835 : 0.735) - (spec.band === 'knees' ? 0.1 : 0);
    const sink = low - 0.02 * (lead - trail);
    pose = trunkPose(
      sink,
      crossed ? -0.02 : -0.14,
      crossed ? 0.08 : spec.band === 'knees' ? 0.46 : 0.34,
    );
    setFoot(pose, 'L', v(spread, 0.06 * Math.sin(Math.PI * lead), 0.02), undefined, v(0.2, 0.1, 1));
    setFoot(
      pose,
      'R',
      v(-spread, 0.06 * Math.sin(Math.PI * trail), 0.02),
      undefined,
      v(-0.2, 0.1, 1),
    );
    scrollTurf(eq, middle, pace, true);
    phaseIndex = t < 0.38 ? 0 : t < 0.52 ? 1 : t < 0.9 ? 2 : 3;
  } else {
    const heading = way === 'forward' ? 1 : -1;
    const pace = 0.56;
    pose = trunkPose(0.735, -0.14, heading > 0 ? 0.3 : 0.46);
    const swings = { L: during(t, 0.04, 0.46), R: during(t, 0.54, 0.96) };
    for (const side of SIDES) {
      const s = signOf(side);
      const swing = swings[side];
      const z = heading * pace * (swing - t + (side === 'L' ? -0.25 : 0.25));
      const arc = Math.sin(Math.PI * swing);
      // Each foot passes in close, then plants out wide.
      setFoot(pose, side, v(s * (0.27 - 0.07 * arc), 0.07 * arc, z), undefined, v(s * 0.2, 0.1, 1));
    }
    scrollTurf(eq, heading * pace * t, pace / 2, false);
    phaseIndex = t < 0.46 ? 0 : t < 0.54 ? 1 : t < 0.96 ? 2 : 3;
  }

  if (crossed) {
    hangArms(pose, 0.22, 0.12, 0.44);
    clampPoseArms(pose);
    const under = (side: 'L' | 'R') => pose[`foot${side}`].clone().add(v(0, 0.016, 0.06));
    bandThrough(eq, [pose.handL, under('R'), under('L'), pose.handR]);
    pose.handGripAxisL = v(-1, 0, 0);
    pose.handGripAxisR = v(-1, 0, 0);
  } else {
    // Fists together in front of the chest, out of the way of the hips.
    for (const side of SIDES) {
      const s = signOf(side);
      const spine = pose.ribcage.clone().sub(pose.pelvis).normalize();
      const at = pose.ribcage
        .clone()
        .addScaledVector(spine, -0.03)
        .addScaledVector(pose.torsoForward, 0.24);
      setHand(pose, side, at.add(v(s * 0.05, 0, 0)), v(s * 0.8, -0.6, 0));
      pose[`handPosture${side}`] = 'fist';
    }
    if (spec.band === 'forefoot') bandAroundForefeet(eq, pose);
    else if (spec.band === 'knees') bandAroundKnees(eq, pose);
    else bandAroundAnkles(eq, pose);
  }
  pose.headForward = dir(0, 0, 1);
  return { pose, phaseIndex, contraction01: 1, cycle01: t };
}
