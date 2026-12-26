import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { hangChain, showPressKit } from '@/reboot/workout/studio3d/equipmentProps';
import {
  aimLeg,
  easeInOut,
  keyframes,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import { RIG_DIMS, type RigPose } from '@/reboot/workout/studio3d/rigTypes';
import { holdRings } from '@/reboot/workout/studio3d/animations/builders/push/pushups';
import {
  ARM_REACH,
  breath,
  mix,
  mixV,
  on,
  plantHand,
  shoulderAt,
  SIDES,
  v,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/push/shared';

export type DipSpec = {
  kind: 'dip';
  on?: 'bars' | 'rings' | 'front_bar' | 'back_bar' | 'bench';
  /** `chest` leans forward with the elbows out, `upright` keeps the trunk vertical. */
  style?: 'chest' | 'upright' | 'wide';
  /** Plate hanging from a dip belt, or lying on the thighs for bench dips. */
  weighted?: boolean;
  /** Steps back up on a box instead of pressing. */
  negative?: boolean;
  /** Feet on a box (bench dips). */
  feetUp?: boolean;
  /** Straight legs held level in front. */
  lSit?: boolean;
  /** Straight-arm support, held still. */
  support?: boolean;
};

const SPINE = 0.44;
const BAR_Y = 1.15;
const LOW_BAR_Y = 1.22;

/** Trunk leaning forward by `lean` radians from the hips. */
function leaning(pelvis: THREE.Vector3, lean: number): RigPose {
  const along = v(0, Math.cos(lean), Math.sin(lean));
  return {
    pelvis,
    ribcage: pelvis.clone().addScaledVector(along, SPINE),
    head: pelvis.clone().addScaledVector(along, SPINE + 0.2),
    torsoForward: v(0, -along.z, along.y),
    torsoRight: v(-1, 0, 0),
    handL: v(0.3, BAR_Y, 0),
    handR: v(-0.3, BAR_Y, 0),
    footL: v(0.1, 0, 0),
    footR: v(-0.1, 0, 0),
    elbowPoleL: v(0.3, 0.2, -0.93),
    elbowPoleR: v(-0.3, 0.2, -0.93),
    kneePoleL: v(0, 0.1, 1),
    kneePoleR: v(0, 0.1, 1),
  };
}

/** Moves the trunk up or down until the arms are as straight as they go. */
function lockOut(pose: RigPose) {
  for (let pass = 0; pass < 4; pass++) {
    const shoulder = shoulderAt(pose, 'L');
    const flat = Math.hypot(shoulder.x - pose.handL.x, shoulder.z - pose.handL.z);
    const rise = pose.handL.y + Math.sqrt(Math.max(0, ARM_REACH ** 2 - flat ** 2)) - shoulder.y;
    for (const p of [pose.pelvis, pose.ribcage, pose.head]) p.y += rise;
  }
}

/** Hangs both legs: `back` is how far the shins fold behind, `ahead` tips straight legs forward. */
function hangLegs(pose: RigPose, back: number, ahead: number, width = 0.1) {
  for (const side of SIDES) {
    const hip = pose.pelvis.y - 0.02;
    const length = RIG_DIMS.thigh + RIG_DIMS.shin - 0.02;
    const foot = back
      ? v(width, hip - 0.62, pose.pelvis.z - back)
      : v(width, hip - length * Math.cos(ahead) - 0.03, pose.pelvis.z + length * Math.sin(ahead));
    pose[`foot${side}`].copy(on(side, foot));
    pose[`footForward${side}`] = back ? v(0, -0.88, 0.2).normalize() : v(0, -0.62, 0.78);
  }
}

export function createDipEvaluator(spec: DipSpec): ExerciseEvaluator {
  const { on: rail = 'bars', style = 'chest' } = spec;
  if (rail === 'bench') return createBenchDip(spec);
  return ({ eq, depth, phaseIndex, cycle01 }) => {
    let down = spec.support ? 0 : depth;
    let phase: Phase = phaseIndex;
    // Negatives: feet find the box at the bottom and the legs do the lifting
    let standing = 0;
    if (spec.negative) {
      down = keyframes(cycle01, [
        [0, 0],
        [0.52, 1],
        [0.62, 1],
        [0.82, 0],
      ]);
      standing = keyframes(cycle01, [
        [0, 0],
        [0.5, 0],
        [0.61, 1],
        [0.83, 1],
        [0.94, 0],
      ]);
      phase = cycle01 < 0.5 ? 0 : cycle01 < 0.61 ? 1 : cycle01 < 0.83 ? 2 : 3;
    }
    const pose =
      rail === 'front_bar'
        ? frontBar(down)
        : rail === 'back_bar'
          ? backBar(down)
          : betweenRails(rail, style, down, spec.support ? breath(cycle01) * 0.002 : 0);
    if (rail === 'bars') {
      eq.dipBars.visible = true;
    } else if (rail === 'rings') {
      const out = spec.support ? 1 : 1 - easeInOut(down);
      const low = style === 'wide' ? 0.75 : Math.PI / 2;
      const high = style === 'wide' ? Math.PI / 2 : 2.25;
      holdRings(eq, pose, mix(low, high, out), 0, 0.52);
    } else {
      const kit = showPressKit(eq.use('pressKit'), ['barStand']);
      kit.lowBar.position.y = LOW_BAR_Y;
    }
    if (spec.lSit) {
      for (const side of SIDES) {
        const level = on(side, v(0.02, 0.02, 1));
        aimLeg(pose, side, level, level, v(0, 0.35, 0.94));
      }
    }
    if (standing > 0) {
      for (const side of SIDES) {
        const step = on(side, v(0.09, 0.512, 0.2));
        const foot = pose[`foot${side}`];
        const lift = Math.sin(Math.min(1, standing) * Math.PI) * 0.06;
        foot.lerp(step, standing);
        foot.y += lift;
        pose[`footForward${side}`] = mixV(
          pose[`footForward${side}`] ?? v(0, 0, 1),
          v(0, 0, 1),
          standing,
        ).normalize();
      }
    }
    if (spec.negative) {
      const box = eq.use('plyoBox').root;
      box.position.set(0, 0, 0.34);
      box.scale.set(0.74, 1, 0.9);
    }
    if (spec.weighted) hangPlate(eq, pose, rail === 'rings' ? 1.08 : 1);
    return {
      pose,
      phaseIndex: phase,
      contraction01: spec.support ? 0.85 : 0.35 + 0.65 * down * (1 - 0.6 * standing),
      cycle01,
    };
  };
}

function betweenRails(
  rail: 'bars' | 'rings',
  style: NonNullable<DipSpec['style']>,
  down: number,
  sway: number,
): RigPose {
  const rings = rail === 'rings';
  const upright = style === 'upright';
  const lean = upright ? mix(0.03, 0.09, down) : mix(rings ? 0.2 : 0.28, 0.56, down);
  const drop = (upright ? 0.27 : style === 'wide' ? 0.33 : 0.32) * down;
  const pose = leaning(v(0, 1.24, upright ? -0.02 : -0.09), lean);
  const grip = rings ? mix(0.285, style === 'wide' ? 0.42 : 0.3, down) : 0.3;
  for (const side of SIDES) {
    pose[`hand${side}`].copy(on(side, v(grip, BAR_Y + sway, 0.02)));
    if (!rings) pose[`handGripAxis${side}`] = v(0, 0, side === 'L' ? -1 : 1);
    pose[`elbowPole${side}`]
      .copy(
        on(
          side,
          upright
            ? v(0.12, 0.2, -0.97)
            : style === 'wide'
              ? v(0.92, 0.25, -0.3)
              : v(0.5, 0.2, -0.84),
        ),
      )
      .normalize();
  }
  // Straight arms at the top, then the whole trunk sinks from there
  const top = leaning(v(0, 1.24, upright ? -0.02 : -0.09), upright ? 0.03 : rings ? 0.2 : 0.28);
  top.handL.copy(on('L', v(rings ? 0.285 : 0.3, BAR_Y + sway, 0.02)));
  lockOut(top);
  // Leaning lowers the chest too, so the hips only travel the difference
  const turn = SPINE * (Math.cos(upright ? 0.03 : rings ? 0.2 : 0.28) - Math.cos(lean));
  const rise = top.pelvis.y - 1.24 - drop + turn;
  const back = upright ? 0 : 0.06 * down;
  for (const p of [pose.pelvis, pose.ribcage, pose.head]) {
    p.y += rise;
    p.z -= back;
  }
  if (!upright) pose.headForward = v(0, -0.25, 0.97);
  hangLegs(pose, upright ? 0 : 0.26, upright ? 0.03 : 0, upright ? 0.07 : 0.1);
  return pose;
}

/** One bar in front of the hips: the chest folds over it at the bottom. */
function frontBar(down: number): RigPose {
  const top = leaning(v(0, 1.2, -0.16), 0.22);
  top.handL.copy(v(0.27, LOW_BAR_Y, 0));
  lockOut(top);
  const lean = mix(0.22, 0.62, down);
  const barY = LOW_BAR_Y;
  const low = leaning(v(0, 0, 0), 0.62);
  // Lower chest lands on the bar
  const chest = v(0, barY, 0).addScaledVector(low.torsoForward, -0.145);
  const along = low.ribcage.clone().normalize();
  const bottom = chest.clone().addScaledVector(along, 0.07 - SPINE);
  const pelvis = mixV(top.pelvis, bottom, down);
  // Swing back around the bar on the way instead of cutting through it
  pelvis.z -= Math.sin(down * Math.PI) * 0.035;
  const pose = leaning(pelvis, lean);
  for (const side of SIDES) {
    pose[`hand${side}`].copy(on(side, v(0.27, barY, 0)));
    pose[`handGripAxis${side}`] = v(1, 0, 0);
    pose[`elbowPole${side}`].copy(on(side, v(0.4, 0.45, -0.8))).normalize();
  }
  pose.headForward = v(0, -0.2, 0.98);
  hangLegs(pose, 0, mix(0.12, 0.36, down));
  return pose;
}

/** One bar behind the hips: the body sinks in front of it and the elbows travel back. */
function backBar(down: number): RigPose {
  const barY = LOW_BAR_Y;
  const top = leaning(v(0, 1.16, 0.165), 0.06);
  top.handL.copy(v(0.29, barY, 0));
  lockOut(top);
  const pelvis = mixV(top.pelvis, v(0, top.pelvis.y - 0.29, 0.2), down);
  const pose = leaning(pelvis, mix(0.06, 0.3, down));
  for (const side of SIDES) {
    pose[`hand${side}`].copy(on(side, v(0.29, barY, 0)));
    pose[`handGripAxis${side}`] = v(1, 0, 0);
    pose[`elbowPole${side}`].copy(on(side, v(0.35, 0.35, -0.87))).normalize();
  }
  pose.headForward = v(0, -0.1, 0.99);
  hangLegs(pose, 0, mix(0.08, 0.2, down));
  return pose;
}

/** Plate hanging in front of the thighs from the ring of a dip belt. */
function hangPlate(eq: EquipmentSet, pose: RigPose, slack: number) {
  const kit = showPressKit(eq.use('pressKit'), ['belt', 'chains']);
  const up = pose.ribcage.clone().sub(pose.pelvis).normalize();
  kit.belt.scale.set(slack, 1, slack);
  kit.belt.position.copy(pose.pelvis).addScaledVector(up, 0.09);
  const ring = kit.belt.position.clone().add(v(0, -0.02, 0.17));
  const links = 7;
  const bottom = ring.y - links * 0.042;
  hangChain(kit.chainL, ring, 0, links);
  for (const link of kit.chainR) link.visible = false;
  const plate = eq.use('weightPlate').root;
  plate.position.set(0, bottom - 0.15, ring.z + 0.01);
  plate.rotation.set(0, 0, 0);
}

function createBenchDip({ feetUp, weighted }: DipSpec): ExerciseEvaluator {
  const heel = feetUp ? 0.55 : 0.04;
  const top = leaning(v(0, 0.55, 0.03), -0.06);
  top.handL.copy(v(0.24, 0.455, -0.19));
  lockOut(top);
  return ({ eq, depth, phaseIndex, cycle01 }) => {
    const pelvis = top.pelvis.clone().add(v(0, -0.27 * depth, 0.02 * depth));
    const pose = leaning(pelvis, mix(-0.06, 0.02, depth));
    for (const side of SIDES) {
      plantHand(pose, side, on(side, v(0.24, 0.455, -0.19)), undefined, on(side, v(0.1, 0, 1)));
      pose[`elbowPole${side}`].copy(on(side, v(0.2, 0.2, -0.95))).normalize();
      pose[`foot${side}`].copy(on(side, v(0.11, heel, feetUp ? 0.89 : 0.79)));
      pose[`footForward${side}`] = v(0, 0.92, feetUp ? 0.25 : 0.4).normalize();
      pose[`kneePole${side}`].set(0, 1, 0);
    }
    pose.headForward = v(0, -0.05, 1);
    const bench = eq.flatBench;
    bench.visible = true;
    bench.rotation.set(0, Math.PI / 2, 0);
    bench.position.set(0, 0, -0.34);
    if (feetUp) eq.use('plyoBox').root.position.set(0, 0, 1.09);
    if (weighted) {
      const hip = pelvis.clone();
      const ankle = v(0, heel + 0.03, 0.75);
      const leg = ankle.sub(hip).normalize();
      const normal = v(0, leg.z, -leg.y);
      const plate = eq.use('weightPlate').root;
      plate.position.copy(hip).addScaledVector(leg, 0.34).addScaledVector(normal, 0.105);
      plate.quaternion.setFromUnitVectors(v(0, 0, 1), normal);
    }
    return { pose, phaseIndex, contraction01: 0.35 + 0.65 * depth, cycle01 };
  };
}
