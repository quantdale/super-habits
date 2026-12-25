import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import { easeInOut, type ExerciseAnimContext } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { Side } from '@/reboot/workout/studio3d/rigTypes';
import { scrollTurf, step } from '@/reboot/workout/studio3d/animations/builders/core/kit';
import type { LowerSpec } from '@/reboot/workout/studio3d/animations/builders/lowerMotion';
import { applyLoad } from '@/reboot/workout/studio3d/animations/builders/lower/loads';
import { repOf } from '@/reboot/workout/studio3d/animations/builders/lower/squats';
import {
  dir,
  lerp,
  onChest,
  onToes,
  placeBlocks,
  ramp,
  setFoot,
  setHand,
  signOf,
  standHeight,
  trunkPose,
  v,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';

const SIDES = ['L', 'R'] as const;
const KNEE_AHEAD = v(0, 0.1, 1);

/** Pistol down, a tucked roll onto the upper back, and momentum forward onto the same foot. */
export function evalCandlestick(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  eq.floorMat.visible = true;
  eq.floorMat.position.z = -0.55;
  const down = ramp(t, [
    [0, 0],
    [0.22, 1],
    [0.76, 1],
    [0.94, 0],
  ]);
  const sit = ramp(t, [
    [0.22, 0],
    [0.3, 1],
    [0.62, 1],
    [0.72, 0],
  ]);
  const roll = ramp(t, [
    [0.29, 0],
    [0.44, 1],
    [0.49, 1],
    [0.64, 0],
  ]);
  const sat = { y: 0.135, z: -0.4, lean: -0.1 };
  const over = { y: 0.42, z: -0.66, lean: -2.2 };
  const y = lerp(lerp(lerp(0.868, 0.375, down), sat.y, sit), over.y, roll);
  const z = lerp(lerp(lerp(-0.02, -0.19, down), sat.z, sit), over.z, roll);
  const lean = lerp(lerp(lerp(0.05, 0.55, down), sat.lean, sit), over.lean, roll);
  const x = 0.03;
  const pose = trunkPose(y, z, lean, x);
  // Chin stays tucked, so the head never carries weight.
  const front = pose.torsoForward.clone();
  const spine = pose.ribcage.clone().sub(pose.pelvis).normalize();
  pose.head.addScaledVector(front, 0.07 * roll);
  pose.headForward = front
    .clone()
    .addScaledVector(spine, -0.55 * roll)
    .normalize();

  // Knees fold to the chest during the roll and the working foot lands close to the hips.
  const tucked = pose.pelvis.clone().addScaledVector(front, 0.4).addScaledVector(spine, 0.06);
  const stand = v(0.12, 0, 0.02);
  const footL = stand.clone().lerp(tucked.clone().add(v(0.1, 0, 0)), roll);
  setFoot(
    pose,
    'L',
    footL,
    v(0, 0, 1).lerp(
      spine
        .clone()
        .multiplyScalar(-1)
        .add(v(0, 0.4, 0)),
      roll,
    ),
    v(0.05, 0.1, 1).lerp(front.clone().add(spine), roll),
  );
  const angle = lerp(0.42, 1.45, down);
  const long = v(
    -0.09,
    pose.pelvis.y - Math.cos(angle) * 0.8 + 0.06 * sit,
    pose.pelvis.z + Math.sin(angle) * 0.79,
  );
  setFoot(
    pose,
    'R',
    long.lerp(tucked.clone().add(v(-0.13, 0, 0)), roll),
    dir(0, Math.sin(angle), Math.cos(angle) + 0.1).lerp(
      spine
        .clone()
        .multiplyScalar(-1)
        .add(v(0, 0.4, 0)),
      roll,
    ),
    v(0, 1, 0.3).lerp(front.clone().add(spine), roll),
  );
  for (const side of SIDES) {
    const s = signOf(side);
    const shoulder = onChest(pose, s * 0.196, -0.022, 0);
    const reach = v(-s * 0.02, lerp(-0.42, -0.02, down), lerp(0.26, 0.49, down));
    const hug = onChest(pose, s * 0.24, -0.2, 0.36);
    setHand(pose, side, shoulder.add(reach).lerp(hug, roll), v(s, -0.6, 0));
    pose[`handPosture${side}`] = 'neutral';
  }
  const phaseIndex: Phase = t < 0.24 ? 0 : t < 0.52 ? 1 : t < 0.72 ? 2 : 3;
  return { pose, phaseIndex, contraction01: down, cycle01: t };
}

/** Squat on the left leg with the right ankle resting across its thigh. */
export function evalFigureFour(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = repOf(spec, ctx);
  const pose = trunkPose(lerp(0.862, 0.56, d), -0.02 - 0.24 * d, 0.06 + 0.62 * d, 0.05);
  setFoot(pose, 'L', v(0.1, 0, 0.03), undefined, KNEE_AHEAD);
  const rig = solveRig(pose);
  const thigh = rig.L.knee.clone().sub(rig.L.hip).normalize();
  const top = v(0, -thigh.z, thigh.y).multiplyScalar(-1);
  const ankle = rig.L.hip.clone().lerp(rig.L.knee, 0.74).addScaledVector(top, 0.115);
  // The shin lies across the thigh, so the sole faces the far side and the toes point ahead.
  const across = dir(1, -0.12, 0.05);
  setFoot(
    pose,
    'R',
    ankle.addScaledVector(across, 0.085),
    top.clone().add(v(0, 0.1, 0.25)),
    v(-1, -0.25, 0.45),
  );
  applyLoad(eq, pose, spec.load ?? 'reach', { depth: Math.max(0.45, d) });
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/** Standing sideways on a step, the free hip drops below level and then hikes above it. */
export function evalHipHike(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = repOf(spec, ctx);
  const top = 0.16;
  placeBlocks(eq, [{ x: 0.26, z: 0, top, width: 0.46, depth: 0.44 }]);
  // Positive tilt drops the free (right) side of the pelvis.
  const tilt = lerp(-0.14, 0.26, d);
  const hip = 0.1;
  const stance = v(0.12, top, 0.02);
  const height = top + 0.872;
  const pose = trunkPose(height - hip * Math.sin(tilt), 0, 0.03, stance.x - hip * Math.cos(tilt));
  pose.pelvisRight = dir(-Math.cos(tilt), -Math.sin(tilt), 0);
  setFoot(pose, 'L', stance, undefined, KNEE_AHEAD);
  const free = pose.pelvis.clone().addScaledVector(pose.pelvisRight, hip);
  setFoot(pose, 'R', free.add(v(-0.01, -0.868, 0.04)), v(0, 0.15, 1), KNEE_AHEAD);
  applyLoad(eq, pose, spec.load ?? 'hands_on_hips', { depth: 0 });
  return { pose, phaseIndex, contraction01: 1 - d, cycle01: ctx.cycle01 };
}

/** Balance on the left leg while the right foot lifts over the edge of a step to tap its top. */
export function evalToeTap(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  showOddPart(eq, 'stepBench').position.z = 0.46;
  const lift = ramp(t, [
    [0.12, 0],
    [0.3, 1],
    [0.42, 0],
    [0.54, 0],
    [0.68, 0.9],
    [0.9, 0],
  ]);
  const over = ramp(t, [
    [0.12, 0],
    [0.36, 1],
    [0.56, 1],
    [0.88, 0],
  ]);
  const shift = ramp(t, [
    [0, 0],
    [0.12, 1],
    [0.86, 1],
    [1, 0],
  ]);
  const pose = trunkPose(0.868, 0.0, 0.03, 0.055 * shift);
  setFoot(pose, 'L', v(0.09, 0, 0.0), undefined, KNEE_AHEAD);
  const tap = 0.202 * over;
  setFoot(
    pose,
    'R',
    v(-0.1, tap + 0.26 * lift, lerp(0, 0.37, over)),
    v(0, -0.12 * over + 0.15 * lift, 1),
    v(0, 0.3, 1),
  );
  applyLoad(eq, pose, spec.load ?? 'arms_out', { depth: 0 });
  const phaseIndex: Phase = t < 0.12 ? 0 : t < 0.36 ? 1 : t < 0.58 ? 2 : 3;
  return { pose, phaseIndex, contraction01: lift, cycle01: t };
}

type StepPattern = NonNullable<LowerSpec['pattern']>;

/** Where one foot is through a step-up pattern: 0 on the floor behind, 1 on the platform. */
function onPlatform(t: number, up: number, down: number, take = 0.17) {
  return ramp(t, [
    [up, 0],
    [up + take, 1],
    [down, 1],
    [down + take, 0],
  ]);
}

/** Step platform routines, counted in fours: basic, alternating lead, and three-knee repeater. */
export function evalStepPattern(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  const pattern: StepPattern = spec.pattern ?? 'basic';
  const top = 0.202;
  showOddPart(eq, 'stepBench').position.z = 0.3;
  const alternates = pattern !== 'basic' && pattern !== 'pump';
  const half = alternates ? (t * 2) % 1 : t;
  const lead: Side = alternates && t >= 0.5 ? 'L' : 'R';
  const trail: Side = lead === 'R' ? 'L' : 'R';

  let knee = 0;
  let leadUp: number;
  let trailUp: number;
  let phaseIndex: Phase;
  if (pattern === 'repeater') {
    // The lead foot stays on the corner while the other knee pumps three times.
    leadUp = onPlatform(half, 0, 0.88, 0.11);
    const pump =
      half < 0.12 || half > 0.86 ? 0 : Math.sin(((half - 0.12) / 0.74) * Math.PI * 3) ** 2;
    knee = pump;
    trailUp = pump;
    phaseIndex = half < 0.12 ? 0 : half < 0.61 ? 1 : half < 0.86 ? 2 : 3;
  } else if (pattern === 'poise') {
    leadUp = onPlatform(half, 0.04, 0.8, 0.18);
    trailUp = onPlatform(half, 0.22, 0.62, 0.18);
    phaseIndex = half < 0.22 ? 0 : half < 0.4 ? 1 : half < 0.62 ? 2 : 3;
  } else {
    leadUp = onPlatform(half, 0.02, 0.52, 0.2);
    trailUp = onPlatform(half, 0.27, 0.77, 0.2);
    phaseIndex = Math.min(3, Math.floor(half * 4)) as Phase;
  }

  const both = pattern === 'repeater' ? leadUp : (leadUp + trailUp) / 2;
  const s = signOf(lead);
  const side = pattern === 'repeater' ? 0.07 * s * leadUp : 0.03 * s * (leadUp - trailUp);
  const floorHips = 0.858;
  const pose = trunkPose(
    floorHips + top * (pattern === 'repeater' ? easeInOut(leadUp) * (0.75 + 0.25 * knee) : both),
    lerp(-0.13, 0.27, both),
    0.07 + 0.06 * (leadUp - trailUp),
    side,
  );
  const place = (foot: Side, up: number, high: number) => {
    const moving = Math.sin(Math.PI * up);
    if (up < 0.02 && pattern !== 'repeater') {
      // The foot still on the floor rolls up on to its toes as the other leg lifts the body.
      const planted = onToes(signOf(foot) * 0.1, 0.057, 0.62 * (foot === lead ? trailUp : leadUp));
      setFoot(pose, foot, planted.at, planted.toe, KNEE_AHEAD);
      return;
    }
    const x = signOf(foot) * 0.1;
    setFoot(
      pose,
      foot,
      v(x, top * easeInOut(Math.min(1, up * 1.6)) + 0.1 * moving + high, lerp(-0.12, 0.29, up)),
      v(0, -0.3 * moving, 1),
      KNEE_AHEAD,
    );
  };
  place(lead, leadUp, 0);
  if (pattern === 'repeater') {
    // Ball of the foot taps the floor behind between the knee drives.
    const tap = onToes(signOf(trail) * 0.1, 0.06, 0.45);
    const raised = v(signOf(trail) * 0.09, pose.pelvis.y - 0.46, pose.pelvis.z + 0.34);
    setFoot(
      pose,
      trail,
      tap.at.lerp(raised, knee),
      tap.toe.lerp(v(0, -0.1, 1), knee),
      v(0, 0.35, 1),
    );
    const settle =
      1 -
      ramp(half, [
        [0, 0],
        [0.1, 1],
        [0.88, 1],
        [1, 0],
      ]);
    pose[`foot${trail}`].lerp(v(signOf(trail) * 0.1, 0, -0.12), settle);
    pose[`footForward${trail}`]?.lerp(v(0, 0, 1), settle).normalize();
  } else place(trail, trailUp, 0);

  if (pattern === 'pump') {
    // Curl up as the feet climb, lower as they come down.
    for (const each of SIDES) {
      const q = signOf(each);
      const curl = 0.12 + 2.05 * both;
      const elbow = onChest(pose, q * 0.27, -0.28, 0.01);
      setHand(
        pose,
        each,
        elbow.add(v(0, -Math.cos(curl) * 0.25, Math.sin(curl) * 0.25)),
        v(q * 0.2, -0.3, -1),
      );
    }
    eq.dumbbellL.visible = eq.dumbbellR.visible = true;
    for (const each of SIDES) {
      const bell = each === 'L' ? eq.dumbbellL : eq.dumbbellR;
      bell.position.copy(pose[`hand${each}`]);
      pose[`handGripAxis${each}`] = v(1, 0, 0);
    }
  } else if (pattern === 'repeater') {
    for (const each of SIDES) {
      const q = signOf(each);
      const shoulder = onChest(pose, q * 0.196, -0.022, 0);
      const high = shoulder.clone().add(v(q * 0.06, 0.47, 0.12));
      const low = shoulder.clone().add(v(q * 0.05, -0.34, 0.2));
      setHand(pose, each, high.lerp(low, knee), v(q, -0.3, -0.2));
      pose[`handPosture${each}`] = 'fist';
    }
  } else if (pattern === 'poise') applyLoad(eq, pose, 'arms_at_sides');
  else {
    for (const each of SIDES) {
      const q = signOf(each);
      const swing = 0.4 * Math.sin(t * Math.PI * 4) * q;
      setHand(pose, each, onChest(pose, q * 0.25, -0.25, 0.16 + 0.2 * swing), v(q * 0.4, -0.5, -1));
      pose[`handPosture${each}`] = 'fist';
    }
  }
  return { pose, phaseIndex, contraction01: both, cycle01: t };
}

/** Deep walk down the turf: the hips never rise while the feet take short steps. */
export function evalDuckWalk(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  const stride = 0.5;
  scrollTurf(eq, -stride * t);
  const bell = spec.load === 'hang_kettlebell';
  const pose = trunkPose(bell ? 0.6 : 0.5, bell ? -0.14 : -0.17, bell ? 0.38 : 0.34);
  pose.pelvis.x = pose.ribcage.x = pose.head.x = 0.03 * Math.cos((t - 0.3) * Math.PI * 2);
  for (const side of SIDES) {
    const s = signOf(side);
    const c = (t + (side === 'L' ? 0 : 0.5)) % 1;
    const { travel, lift } = step(c, 0, stride, 0.07);
    setFoot(
      pose,
      side,
      v(s * 0.24, 0.013 + lift, travel + 0.03),
      v(s * 0.35, 0, 1),
      v(s * 0.5, 0.1, 1),
    );
  }
  applyLoad(eq, pose, spec.load ?? 'arms_out');
  const phaseIndex = Math.min(3, Math.floor(t * 4)) as Phase;
  return { pose, phaseIndex, contraction01: 0.8, cycle01: t };
}

/** Forward, sideways and backward lunges with the same leg, passing through a tall stand. */
export function evalThreeWayLunge(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  const go = (from: number) =>
    ramp(t, [
      [from, 0],
      [from + 0.11, 1],
      [from + 0.15, 1],
      [from + 0.27, 0],
    ]);
  const [ahead, aside, behind] = [go(0.01), go(0.32), go(0.63)];
  const deep = Math.max(ahead, aside, behind);
  const eased = (d: number) => easeInOut(Math.min(1, d * 1.35));
  const pose = trunkPose(
    0.868 - 0.36 * ahead - 0.37 * aside - 0.36 * behind,
    -0.02 + 0.33 * ahead - 0.2 * aside - 0.27 * behind,
    0.05 + 0.12 * ahead + 0.5 * aside + 0.2 * behind,
    0.3 * aside,
  );
  const [fa, fs, fb] = [eased(ahead), eased(aside), eased(behind)];
  const arc = 0.09 * Math.sin(Math.PI * (fa + fs + fb));
  const trail = onToes(0.12, -0.44, 0.62);
  setFoot(
    pose,
    'L',
    v(0.12 + 0.52 * fs, arc + trail.at.y * fb, 0.7 * fa + trail.at.z * fb),
    v(0, 0, 1).lerp(trail.toe, fb),
    v(0.15 * fs, 0.1 - 0.95 * behind, 1 - 0.5 * behind),
  );
  // The standing foot rolls onto its toes only for the long step ahead.
  const stance = onToes(-0.12, 0.177, 0.64 * ahead);
  setFoot(pose, 'R', stance.at, stance.toe, v(-0.05 * fs, 0.1 - ahead, 1 - 0.55 * ahead));
  applyLoad(eq, pose, spec.load ?? 'hands_on_hips', { depth: deep });
  const phaseIndex: Phase = t < 0.29 ? 0 : t < 0.6 ? 1 : t < 0.9 ? 2 : 3;
  return { pose, phaseIndex, contraction01: deep, cycle01: t };
}

/** Split squat held at mid depth while the front heel rises and lowers, or stays up. */
export function evalSplitHeelRaise(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  const hold = spec.isHold ?? false;
  const up = hold
    ? 0.9 + 0.02 * Math.sin(t * Math.PI * 2)
    : ramp(t, [
        [0.14, 0],
        [0.4, 1],
        [0.58, 1],
        [0.95, 0],
      ]);
  const pose = trunkPose(0.6 + 0.02 * up, 0.12, 0.12);
  const front = onToes(0.12, 0.5, 0.5 * up);
  setFoot(pose, 'L', front.at, front.toe, KNEE_AHEAD);
  const back = onToes(-0.12, -0.18, 0.66);
  setFoot(pose, 'R', back.at, back.toe, v(0, -0.9, 0.4));
  applyLoad(eq, pose, spec.load ?? 'hands_on_hips', { depth: 1 });
  const phaseIndex: Phase = hold
    ? (spec.holdPhase ?? 1)
    : t < 0.14
      ? 0
      : t < 0.4
        ? 1
        : t < 0.6
          ? 2
          : 3;
  return { pose, phaseIndex, contraction01: 0.4 + 0.5 * up, cycle01: t };
}

/** Landmine forward lunge: long arms at the start, the bar end near the chin at the bottom. */
export function evalLandmineForwardLunge(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = repOf(spec, ctx);
  const stepOut = easeInOut(d / 0.68);
  const drop = easeInOut((d - 0.15) / 0.85);
  const home = -0.38;
  const pose = trunkPose(
    lerp(standHeight(0.12, 0.03), 0.52, drop),
    home + 0.02 + 0.33 * d,
    0.06 + 0.1 * d,
  );
  const swing = Math.sin(Math.PI * stepOut);
  setFoot(
    pose,
    'L',
    v(0.12, 0.09 * swing, home + 0.68 * stepOut),
    v(0, 0.3 * swing, 1),
    KNEE_AHEAD,
  );
  const back = onToes(-0.12, home + 0.177, 0.66 * easeInOut((d - 0.2) / 0.6));
  setFoot(pose, 'R', back.at, back.toe, v(0, lerp(0.1, -0.9, d), lerp(1, 0.4, d)));
  applyLoad(eq, pose, 'landmine_arms', { depth: d, landminePivotZ: 1.27 });
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}
