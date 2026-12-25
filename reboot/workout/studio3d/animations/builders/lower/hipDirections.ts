import type * as THREE from 'three';
import type { ExerciseAnimContext } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import { clampPoseArms } from '@/reboot/workout/studio3d/animations/builders/common';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { LowerSpec } from '@/reboot/workout/studio3d/animations/builders/lowerMotion';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import { cuffRightAnkle } from '@/reboot/workout/studio3d/animations/builders/lower/hipIso';
import { applyLoad } from '@/reboot/workout/studio3d/animations/builders/lower/loads';
import {
  bandAroundAnkles,
  bandThrough,
  lerp,
  ramp,
  setFoot,
  setHand,
  signOf,
  trunkPose,
  v,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';

const KNEE_AHEAD = v(0, 0.1, 1);

export type LegDrive =
  'forward' | 'back' | 'diagonal' | 'cross' | 'behind' | 'toe_in' | 'across' | 'sagittal';

type Swing = {
  /** Right leg at the start and the end of the pull: radians out to its side, radians forward. */
  from: readonly [number, number];
  to: readonly [number, number];
  /** Where the low anchor stands, as a turn from straight ahead toward the figure's left. */
  anchor: number;
  lean?: number;
  band?: boolean;
};

const SWINGS: Record<LegDrive, Swing> = {
  forward: { from: [0.02, -0.16], to: [0.02, 0.66], anchor: Math.PI, band: true },
  back: { from: [0.02, 0.14], to: [0.04, -0.4], anchor: 0, lean: 0.07, band: true },
  diagonal: { from: [-0.17, 0.2], to: [0.42, -0.34], anchor: 0.95, lean: 0.12 },
  cross: { from: [-0.31, 0.2], to: [0.6, 0.03], anchor: Math.PI / 2 },
  behind: { from: [-0.24, -0.26], to: [0.46, -0.24], anchor: Math.PI / 2, lean: 0.08 },
  toe_in: { from: [-0.06, 0.24], to: [0.52, 0.17], anchor: Math.PI / 2 },
  across: { from: [0.55, 0.02], to: [-0.31, 0.24], anchor: -Math.PI / 2 },
  sagittal: { from: [0.02, 0.62], to: [0.03, -0.34], anchor: 0, lean: 0.78 },
};

/** The right leg moves against a low cable or band; `drive` says in which direction. */
export function evalCuffedLeg(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const drive = spec.drive ?? 'diagonal';
  const swing = SWINGS[drive];
  const work = spec.isHold ? 1 + 0.01 * Math.sin(ctx.cycle01 * Math.PI * 2) : 1 - ctx.depth;
  const lean = swing.lean ?? 0.03;
  const pose = trunkPose(0.87 - 0.03 * lean, -0.12 * lean, lean, 0.05);
  setFoot(pose, 'L', v(0.115, 0, 0.01), undefined, KNEE_AHEAD);

  const out = lerp(swing.from[0], swing.to[0], work);
  const ahead = lerp(swing.from[1], swing.to[1], work);
  // A leg swinging under the chest folds a little so the foot clears the floor.
  const reach = drive === 'sagittal' ? 0.848 - 0.1 * Math.max(0, ahead) : 0.848;
  const down = Math.sqrt(1 - Math.sin(out) ** 2 - Math.sin(ahead) ** 2);
  const hip = pose.pelvis.clone().add(v(-0.098, 0, 0));
  const toe = v(drive === 'toe_in' ? 0.42 : -0.04, Math.sin(ahead) * 0.8, 1);
  setFoot(
    pose,
    'R',
    hip.add(v(-Math.sin(out), -down, Math.sin(ahead)).multiplyScalar(reach)),
    toe,
    v(toe.x * 0.8, 0.1, 1),
  );
  if (swing.band) anchorBand(eq, pose, swing.anchor);
  else cableFrame(eq, pose, swing.anchor, work, drive === 'sagittal');
  const phaseIndex: Phase = spec.isHold ? (spec.holdPhase ?? 2) : ctx.phaseIndex;
  return { pose, phaseIndex, contraction01: work, cycle01: ctx.cycle01 };
}

/** Low post in front of or behind the figure, with the band looped round the right ankle. */
function anchorBand(eq: EquipmentSet, pose: RigPose, turn: number) {
  applyLoad(eq, pose, 'hands_on_hips');
  const way = Math.cos(turn);
  eq.pullupRig.visible = true;
  eq.pullupRig.position.set(-0.78, 0, way * 1.2);
  const { ankle, knee } = solveRig(pose).R;
  const loop = ankle.clone().lerp(knee, 0.12);
  const at = (x: number) => v(-0.12 + x, 0.16, way * 1.15);
  const round = (x: number) => loop.clone().add(v(x, 0, -way * 0.05));
  bandThrough(eq, [at(0.04), round(0.055), round(-0.055), at(-0.04)]);
}

/** Cable tower turned toward the figure, one or both hands on its uprights. */
function cableFrame(
  eq: EquipmentSet,
  pose: RigPose,
  turn: number,
  work: number,
  bothHands: boolean,
) {
  const PULLEY = 0.98;
  const distance = bothHands ? 0.9 : 0.66;
  const toWorld = (x: number, y: number, z: number): THREE.Vector3 =>
    v(x, y, z).applyAxisAngle(v(0, 1, 0), turn);
  const { cableTower } = eq;
  cableTower.visible = true;
  cableTower.rotation.y = turn;
  cableTower.position.copy(toWorld(0, 0, distance - PULLEY));
  eq.cableStack.position.y = 0.5 + 0.3 * work;
  const upright = (x: number, y: number) => cableTower.position.clone().add(toWorld(x, y, 1.03));
  if (bothHands) {
    for (const side of ['L', 'R'] as const) {
      const s = signOf(side);
      setHand(pose, side, upright(s * 0.34, 0.92), v(s * 0.6, -0.8, 0));
      pose[`handGripAxis${side}`] = v(0, -s, 0);
    }
  } else {
    applyLoad(eq, pose, 'hands_on_hips');
    // The hand nearest the tower holds its front upright.
    const near = turn > 0 ? 'L' : 'R';
    const s = signOf(near);
    const x = turn > 1.2 || turn < 0 ? -s * 0.34 : 0.34;
    setHand(pose, near, upright(x, 1.15), v(s, -0.7, -0.2));
    pose[`handGripAxis${near}`] = v(0, -s, 0);
    pose[`handPosture${near}`] = undefined;
  }
  clampPoseArms(pose);
  cuffRightAnkle(eq, pose, cableTower.position.clone().add(toWorld(0, 0.2, PULLEY)));
}

/** Quarter squat on the left leg while the right foot taps out to the side against an ankle band. */
export function evalLateralTap(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const t = ctx.cycle01;
  const out = ramp(t, [
    [0.08, 0],
    [0.36, 1],
    [0.54, 1],
    [0.92, 0],
  ]);
  const hop = 0.045 * Math.sin(Math.PI * out);
  const pose = trunkPose(0.735, -0.14, 0.34, 0.05);
  setFoot(pose, 'L', v(0.12, 0, 0.02), undefined, v(0.15, 0.1, 1));
  setFoot(pose, 'R', v(lerp(-0.13, -0.47, out), hop, 0.02), undefined, v(-0.15, 0.1, 1));
  applyLoad(ctx.eq, pose, 'hands_on_hips');
  pose.headForward = v(0, 0, 1);
  bandAroundAnkles(ctx.eq, pose);
  const phaseIndex: Phase = t < 0.08 ? 0 : t < 0.36 ? 1 : t < 0.55 ? 2 : 3;
  return { pose, phaseIndex, contraction01: out, cycle01: t };
}
