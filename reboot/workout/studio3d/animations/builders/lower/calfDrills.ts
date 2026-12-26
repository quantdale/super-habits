import {
  easeInOut,
  makeSeatedBase,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import { clampPoseArms } from '@/reboot/workout/studio3d/animations/builders/common';
import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { LowerSpec } from '@/reboot/workout/studio3d/animations/builders/lowerMotion';
import { FOOT_DIMS } from '@/reboot/workout/studio3d/rigTypes';
import { steadyOnWall } from '@/reboot/workout/studio3d/animations/builders/lower/calves';
import { holdSupport } from '@/reboot/workout/studio3d/animations/builders/lower/extraLoads';
import { applyLoad } from '@/reboot/workout/studio3d/animations/builders/lower/loads';
import {
  lerp,
  onToes,
  palmOn,
  ramp,
  setFoot,
  signOf,
  trunkPose,
  v,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';

const SIDES = ['L', 'R'] as const;

/** Heel raises on a chair. With a `side`, both hands press down on that knee. */
export function evalChairCalfRaise(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const lift = 1 - ctx.depth;
  showOddPart(eq, 'chair').position.z = 0;
  const pose = makeSeatedBase(0.585, -0.02, spec.side ? 0.42 : 0.12, 0.42, 0.14);
  for (const side of SIDES) {
    const works = !spec.side || spec.side === side;
    const foot = onToes(signOf(side) * 0.14, 0.57, works ? 0.66 * lift : 0);
    setFoot(pose, side, foot.at, foot.toe, v(signOf(side) * 0.05, 0.6, 1));
  }
  const rig = solveRig(pose);
  for (const side of SIDES) {
    const s = signOf(side);
    const leg = rig[spec.side ?? side];
    const at = leg.knee
      .clone()
      .lerp(leg.hip, spec.side ? 0.18 : 0.45)
      .add(v(spec.side ? s * 0.045 : 0, 0.085, spec.side ? s * 0.02 : 0));
    palmOn(pose, side, at, v(-s * 0.2, -0.1, 1), v(0, 1, 0), v(s * 0.7, 0.1, -0.6));
  }
  clampPoseArms(pose);
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: lift, cycle01: ctx.cycle01 };
}

/** The heel stays where it is while the forefoot tips up (+) or down (-). */
const onHeel = (x: number, top: number, z: number, pitch: number) => ({
  at: v(x, top + 0.004 + FOOT_DIMS.heel * Math.max(0, Math.sin(pitch)), z),
  toe: v(0, Math.sin(pitch), Math.cos(pitch)),
});

/**
 * Both forefeet pull up together: leaning on a wall, on the edge of a step (`platform`), or standing
 * free beside a chair (`support`). `twoUpOneDown` lowers the left forefoot alone.
 */
export function evalToeRaise(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  const both = spec.isHold ? 1 + 0.02 * Math.sin(t * Math.PI * 2) : 1 - easeInOut(ctx.depth);
  let lifts = { L: both, R: both };
  let away = 0;
  let phaseIndex: Phase = spec.isHold ? (spec.holdPhase ?? 2) : ctx.phaseIndex;
  if (spec.twoUpOneDown) {
    lifts = {
      L: ramp(t, [
        [0.03, 0],
        [0.2, 1],
        [0.33, 1],
        [0.86, 0],
      ]),
      R: ramp(t, [
        [0.03, 0],
        [0.2, 1],
        [0.86, 1],
        [0.96, 0],
      ]),
    };
    away = ramp(t, [
      [0.21, 0],
      [0.33, 1],
      [0.84, 1],
      [0.96, 0],
    ]);
    phaseIndex = t < 0.21 ? 0 : t < 0.33 ? 1 : t < 0.84 ? 2 : 3;
  }

  if (spec.platform || spec.support) {
    const top = spec.platform ? 0.2 : 0;
    // The hips shift back a touch to keep the balance over the heels.
    const pose = trunkPose(top + 0.872, -0.035 - 0.03 * both, 0.09 + 0.06 * both);
    for (const side of SIDES) {
      const pitch = lerp(spec.platform ? -0.42 : 0, spec.platform ? 0.42 : 0.5, both);
      const foot = onHeel(signOf(side) * 0.11, top, 0, pitch);
      setFoot(pose, side, foot.at, foot.toe, v(0, 0.1, 1));
    }
    applyLoad(eq, pose, 'arms_at_sides');
    if (spec.platform) {
      const { root } = eq.use('plyoBox');
      root.scale.y = top / 0.51;
      root.position.z = -0.215;
      steadyOnWall(eq, pose);
    } else holdSupport(eq, pose, 'chair', { one: 'R', x: 0.44, z: 0.12 });
    return { pose, phaseIndex, contraction01: both, cycle01: t };
  }

  eq.use('studioWall');
  const pose = trunkPose(0.77 + both * 0.02, -0.235, -0.1, 0);
  for (const side of SIDES) {
    const s = signOf(side);
    const foot = onHeel(s * 0.11, 0, 0.18, 0.62 * lifts[side]);
    if (side === 'R') foot.at.add(v(-0.01, 0.15 * away, 0.06 * away));
    setFoot(pose, side, foot.at, foot.toe, v(0, 0.1 + 0.2 * away, 1));
    palmOn(
      pose,
      side,
      v(s * 0.29, pose.pelvis.y - 0.08, -0.345),
      v(s * 0.2, -1, 0.1),
      v(0, 0, 1),
      v(s * 0.6, -0.5, 0.2),
    );
  }
  return { pose, phaseIndex, contraction01: lifts.L, cycle01: t };
}
