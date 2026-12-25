import {
  aimLeg,
  applyThumbGrip,
  easeInOut,
  keyframes,
  positionRingsAt,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import { bandFromTower, placeTower } from '@/reboot/workout/studio3d/animations/builders/core/kit';
import {
  holdStaff,
  holdSupport,
  wearPart,
} from '@/reboot/workout/studio3d/animations/builders/lower/extraLoads';
import type { LowerSpec } from '@/reboot/workout/studio3d/animations/builders/lowerMotion';
import { applyLoad } from '@/reboot/workout/studio3d/animations/builders/lower/loads';
import { repOf } from '@/reboot/workout/studio3d/animations/builders/lower/squats';
import {
  clamp,
  dir,
  lerp,
  bandThrough,
  onChest,
  placeBlocks,
  ramp,
  setFoot,
  setHand,
  trunkPose,
  type Phase,
  v,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';

const KNEE_AHEAD = v(0, 0.1, 1);
const BOX_TOP = 0.512;

/** Full squat on the left leg with the right leg held straight out in front. */
export function evalPistol(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const rep = repOf(spec, ctx);
  const { phaseIndex } = rep;
  const d = rep.depth * (spec.rom ?? 1);
  const seated = spec.box === 'chair' || spec.box === 'high';
  const floor = spec.box === true ? BOX_TOP : 0;
  const x = 0.03;
  const pose = seated
    ? trunkPose(
        lerp(0.868, spec.box === 'chair' ? 0.565 : 0.578, d),
        -0.02 - 0.31 * d,
        0.05 + 0.62 * d,
        x,
      )
    : trunkPose(floor + lerp(0.868, 0.375, d), -0.02 - 0.17 * d, 0.05 + 0.5 * d, x);
  setFoot(pose, 'L', v(0.12, floor, 0.02), undefined, v(0.05, 0.1, 1));
  if (spec.box === 'chair') showOddPart(eq, 'chair').position.z = -0.53;
  if (spec.box === 'high') eq.use('plyoBox').root.position.z = -0.5;
  if (spec.box === true) {
    // On a box edge the free leg can hang below the standing foot.
    const box = eq.use('plyoBox');
    box.root.position.set(0.36, 0, 0.02);
    const hip = pose.pelvis;
    setFoot(pose, 'R', v(-0.09, hip.y - 0.78 + 0.14 * d, hip.z + 0.2 + 0.22 * d), v(0, 0.5, 1));
  } else {
    // The straight leg pivots up from just off the floor to level at the bottom.
    const angle = lerp(0.42, spec.box === 'chair' ? 0.9 : 1.4, d);
    const hip = pose.pelvis;
    setFoot(
      pose,
      'R',
      v(-0.09, hip.y - Math.cos(angle) * 0.8 - 0.02, hip.z + Math.sin(angle) * 0.8),
      dir(0, Math.sin(angle), Math.cos(angle) * 0.9 + 0.1),
      v(0, 1, 0.3),
    );
    if (spec.bothUp) {
      // The free foot comes down beside the other one at the bottom and helps on the way up.
      const down = ramp(ctx.cycle01, [
        [0.4, 0],
        [0.5, 1],
        [0.82, 1],
        [0.96, 0],
      ]);
      pose.footR.lerp(v(-0.09, 0, 0.02), down);
      pose.footForwardR = dir(0, 0, 1)
        .lerp(pose.footForwardR ?? dir(0, 0, 1), 1 - down)
        .normalize();
      pose.kneePoleR.lerp(KNEE_AHEAD, down).normalize();
    }
  }

  if (spec.assisted) {
    const rings = eq.use('gymRings');
    const z = 0.5;
    rings.root.position.z = z;
    for (const side of ['L', 'R'] as const) {
      setHand(pose, side, v(side === 'L' ? 0.17 : -0.17, 1.02, z), v(0, -1, -0.2));
    }
    positionRingsAt(rings, v(0.17, 1.02, 0), v(-0.17, 1.02, 0));
    applyThumbGrip(pose, v(-1, 0, 0), v(1, 0, 0));
  } else if (spec.band === 'overhead') {
    // Both hands hang on to a long band that runs up to a high anchor ahead.
    for (const side of ['L', 'R'] as const) {
      const s = side === 'L' ? 1 : -1;
      setHand(
        pose,
        side,
        v(x + s * 0.09, lerp(1.42, 1.1, d), lerp(0.44, 0.38, d)),
        v(s * 0.6, -0.8, 0),
      );
    }
    placeTower(eq, 'front', v(0, 0, 0.12), 0);
    bandFromTower(eq, 2.05, pose.handL, pose.handR);
    applyThumbGrip(pose, v(0, 1, -0.3), v(0, 1, -0.3));
  } else applyLoad(eq, pose, spec.load ?? 'reach', { side: spec.side, depth: Math.max(0.5, d) });
  if (spec.support) holdSupport(eq, pose, spec.support, { z: 0.46, y: lerp(1.08, 0.94, d) });
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/** Pistol with the free leg threaded behind the standing ankle and out to the other side. */
export function evalDragonSquat(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { depth: d, phaseIndex } = repOf(spec, ctx);
  const pose = trunkPose(lerp(0.868, 0.4, d), -0.02 - 0.17 * d, 0.05 + 0.48 * d, 0.05);
  setFoot(pose, 'L', v(0.12, 0, 0.04), undefined, v(-0.1, 0.1, 1));
  setFoot(
    pose,
    'R',
    v(lerp(0.2, 0.66, d), lerp(0.16, 0.09, d), lerp(-0.2, 0.0, d)),
    dir(0.9, -0.2, 0.5),
    v(0.6, -0.2 - 0.5 * d, 0.6),
  );
  applyLoad(ctx.eq, pose, 'reach', { depth: Math.max(0.5, d) });
  if (spec.staff) holdStaff(ctx.eq, pose, 'R', v(-0.4, lerp(1.12, 0.92, d), 0.24));
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/** Squat on the left leg with the right shin folded behind until its knee nears the floor. */
export function evalShrimp(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = repOf(spec, ctx);
  const holds = spec.posture === 'shrimp_squat';
  const lift = spec.platform ? 0.16 : 0;
  const pad = spec.pad ?? false;
  const low = pad ? 0.5 : holds ? 0.43 : 0.47;
  const pose = trunkPose(
    lerp(0.868 + lift, low + (lift ? 0.02 : 0), d),
    -0.02 - 0.17 * d,
    0.05 + (holds ? 0.5 : 0.72) * d,
    0.02,
  );
  setFoot(pose, 'L', v(0.11, lift, 0.03), undefined, KNEE_AHEAD);
  // The block is only under the working foot, so the free knee can sink past its edge.
  if (lift) placeBlocks(eq, [{ x: 0.22, z: 0.06, top: lift, width: 0.36, depth: 0.42 }]);
  // The free thigh trails from vertical to well behind the hip as the body sinks past it.
  const thigh = lerp(0.12, holds ? 0.5 : 0.55, d);
  const thighDir = dir(0, -Math.cos(thigh), -Math.sin(thigh));
  const fold = holds ? 2.55 : lerp(1.15, 1.25, d);
  const shinDir = dir(0, -Math.cos(thigh + fold), -Math.sin(thigh + fold));
  // Held foot stays pointed, a little short of the line of the shin so it never flips over.
  const point = thigh + fold - 0.3;
  const toes = holds ? dir(0, -Math.cos(point), -Math.sin(point)) : dir(0, -0.55, -1);
  aimLeg(pose, 'R', thighDir, shinDir, toes);
  if (pad) {
    const { root } = eq.use('balancePad');
    root.position.set(-0.12, 0, -0.42);
    root.scale.set(0.8, 1.1, 0.8);
  }

  applyLoad(eq, pose, spec.load ?? 'reach', { depth: Math.max(0.35, d) });
  if (spec.support) holdSupport(eq, pose, spec.support, { z: 0.44, y: lerp(1.08, 0.96, d) });
  else if (holds) {
    const grip = pose.footR
      .clone()
      .addScaledVector(toes, 0.09)
      .add(v(-0.015, 0, -0.06));
    setHand(pose, 'R', grip, v(-0.6, 0.1, -0.8));
    pose.handPostureR = undefined;
    if (spec.twoHands) {
      setHand(pose, 'L', grip.clone().add(v(0.075, 0.02, -0.01)), v(0.7, 0.1, -0.7));
      pose.handPostureL = undefined;
    }
    if (spec.load === 'plate_reach') {
      // The plate stays in the free hand, held by its rim.
      const { root } = eq.use('weightPlate');
      root.position.copy(pose.handL).add(v(-0.13, 0, 0.02));
      root.scale.setScalar(0.75);
    }
  }
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/**
 * Step-ups. The left foot stays on the box throughout and the rep starts standing on top, so the
 * lowering comes first. `approach` says which side of the box the figure steps up from.
 */
export function evalStepUp(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth, phaseIndex } = repOf(spec, ctx);
  const up = 1 - depth;
  const box = eq.use('plyoBox');
  const tall = { low: 0.5, mid: 0.75, full: 1, tall: 1.2 }[
    spec.platform === true ? 'tall' : spec.platform || 'full'
  ];
  box.root.scale.y = tall;
  const top = BOX_TOP * tall;
  const stand = top + 0.868;
  const load = spec.load ?? 'arms_at_sides';
  const lift = Math.sin(Math.PI * up);

  if (spec.approach === 'side' || spec.approach === 'crossover') {
    const cross = spec.approach === 'crossover';
    // The box is on the figure's left. A side step works the near leg, a crossover the far one.
    box.root.position.set(0.42, 0, 0.02);
    const pose = trunkPose(
      lerp(0.8, stand, up),
      -0.03 * lift,
      0.1 + 0.18 * (1 - up),
      lerp(cross ? -0.1 : -0.06, 0.34, up),
    );
    if (cross) {
      setFoot(pose, 'R', v(0.27, top, 0.08), undefined, v(0.35, 0.1, 1));
      const at = v(
        lerp(0, 0.47, easeInOut(up)),
        lerp(0, top, up ** (load === 'dumbbells' ? 0.36 : 0.42)),
        -0.04 - 0.24 * lift,
      );
      setFoot(pose, 'L', at.add(v(0, 0.24 * lift, 0)), v(0, -0.5 * lift, 1), v(0, 0.1, 1));
    } else {
      setFoot(pose, 'L', v(0.42, top, 0.02), undefined, v(0.15, 0.1, 1));
      const at = v(
        lerp(-0.2, 0.22, easeInOut(up)),
        lerp(0, top, up ** 0.5) + 0.12 * lift,
        0.02 - 0.05 * lift,
      );
      setFoot(pose, 'R', at, v(0, -0.35 * lift, 1), KNEE_AHEAD);
    }
    applyLoad(eq, pose, load, { side: spec.side, depth: 0.3 });
    return { pose, phaseIndex, contraction01: depth, cycle01: ctx.cycle01 };
  }

  box.root.position.z = 0.42;
  const pose = trunkPose(
    lerp(0.8, stand, up),
    -0.1 - (tall > 1 ? 0.05 * lift : 0) + 0.44 * easeInOut(up),
    0.06 + (tall > 1 ? 0.42 : 0.3) * (1 - up),
  );
  setFoot(pose, 'L', v(0.12, top, 0.36), undefined, KNEE_AHEAD);
  setFoot(
    pose,
    'R',
    v(
      -0.12,
      top * up ** (tall > 1 ? 0.8 : 0.5) + (tall > 1 ? 0.17 : 0.13) * lift,
      lerp(-0.26, 0.36, clamp(up, 0, 1) ** (tall > 1 ? 5 : 3)),
    ),
    v(0, -0.5 * lift, 1),
    KNEE_AHEAD,
  );
  if (spec.kneeDrive) {
    // Straight from the floor to a high knee, without touching the box.
    const hip = pose.pelvis;
    setFoot(
      pose,
      'R',
      v(-0.1, lerp(0, stand - 0.47, up ** 0.75), lerp(-0.26, hip.z + 0.32, up ** 2)),
      v(0, -0.5 * lift + 0.12 * up, 1),
      v(0, 0.1 + 0.3 * up, 1),
    );
    for (const side of ['L', 'R'] as const) {
      const s = side === 'L' ? 1 : -1;
      const swing = s * up;
      setHand(
        pose,
        side,
        onChest(pose, s * 0.24, -0.27 + 0.16 * Math.max(0, swing), 0.1 + 0.24 * swing),
        v(s * 0.3, -0.5, -1),
      );
      pose[`handPosture${side}`] = 'fist';
    }
  } else applyLoad(eq, pose, load, { side: spec.side, depth: 0.3 });
  if (spec.pack && load !== 'pack') wearPart(eq, pose, 'pack');
  return { pose, phaseIndex, contraction01: depth, cycle01: ctx.cycle01 };
}

/**
 * Step-downs: the left leg stays on a low step and bends until the free heel taps the floor.
 * `approach` is where that heel goes, and `heels: 'slant'` puts the step under a wedge board.
 */
export function evalStepDown(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = repOf(spec, ctx);
  const wedge = spec.heels === 'slant';
  const forward = spec.approach === 'front';
  const top = wedge ? 0.1 : forward ? 0.22 : 0.27;
  const x = 0.04;
  const stepX = forward ? 0.02 : 0.26;
  placeBlocks(eq, [
    { x: stepX, z: forward ? -0.17 : 0, top, width: 0.46, depth: wedge ? 0.42 : 0.44 },
  ]);
  const sole = v(0.11, top, forward ? -0.12 : 0);
  if (wedge) {
    eq.use('slantBoard').root.position.set(stepX, top, 0);
    sole.y += 0.118;
    sole.z = -0.075;
  }
  const hipDrop = forward ? 0.37 : 0.3;
  const pose = trunkPose(
    sole.y + lerp(0.868, 0.868 - (wedge ? 0.22 : hipDrop), d),
    sole.z - 0.02 - (wedge ? 0.05 : 0.13) * d,
    0.04 + (wedge ? 0.08 : 0.3) * d,
    x,
  );
  setFoot(pose, 'L', sole, wedge ? v(0, -0.354, 1) : undefined, KNEE_AHEAD);
  // Toes pulled up, so the heel is what meets the floor.
  const tap = v(0, 0.45, 1);
  if (forward) {
    setFoot(pose, 'R', v(-0.1, lerp(top + 0.02, 0.028, d), lerp(0.05, 0.24, d)), tap, KNEE_AHEAD);
  } else {
    const ahead = spec.approach === 'side' ? 0 : 0.2;
    const z = sole.z + (wedge ? 0.1 : 0.04);
    setFoot(pose, 'R', v(-0.07, lerp(sole.y + 0.02, 0.028, d), z + ahead * d), tap, KNEE_AHEAD);
  }
  applyLoad(eq, pose, spec.load ?? 'hands_on_hips', { depth: d });
  if (spec.band === 'knee_in') {
    // Pulls the working knee toward the midline, past the front of the free leg.
    placeTower(eq, 'right', v(0, 0, 0.75), 0);
    const { knee } = solveRig(pose).L;
    const anchor = eq.cableTower.localToWorld(v(0, 0.62, 0.98));
    bandThrough(eq, [
      anchor,
      knee.clone().add(v(0.02, 0.0, 0.085)),
      knee.clone().add(v(0.09, 0.0, 0)),
      knee.clone().add(v(0, 0.0, -0.085)),
      knee.clone().add(v(-0.085, 0.0, 0.03)),
    ]);
  }
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/** Decline squat lowered on one leg and pushed back up with both. */
export function evalEccentricDecline(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  const d = keyframes(t, [
    [0, 0],
    [0.55, 1],
    [0.66, 1],
    [0.86, 0],
    [0.93, 0],
  ]);
  const assist = keyframes(t, [
    [0, 0],
    [0.55, 0],
    [0.65, 1],
    [0.86, 1],
    [0.97, 0],
  ]);
  const phaseIndex: Phase = t < 0.55 ? 0 : t < 0.66 ? 1 : t < 0.86 ? 2 : 3;
  eq.use('slantBoard');
  const sole = v(0.1, 0.118, -0.075);
  const toe = v(0, -0.354, 1);
  const pose = trunkPose(
    0.118 + lerp(0.868, 0.62, d),
    sole.z - 0.02 - 0.05 * d,
    0.02 + 0.06 * d,
    0.05 * (1 - assist),
  );
  setFoot(pose, 'L', sole, toe, KNEE_AHEAD);
  const free = v(-0.1, 0.24 - 0.06 * d, 0.24);
  setFoot(
    pose,
    'R',
    free.lerp(v(-0.1, sole.y, sole.z), assist).add(v(0, 0.05 * Math.sin(Math.PI * assist), 0)),
    v(0, lerp(0.3, -0.354, assist), 1),
    KNEE_AHEAD,
  );
  applyLoad(eq, pose, spec.load ?? 'hands_on_hips', { depth: d });
  return {
    pose,
    phaseIndex: phaseIndex,
    contraction01: d,
    cycle01: ctx.cycle01,
  };
}
