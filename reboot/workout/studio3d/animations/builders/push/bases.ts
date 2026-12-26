import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { makeSeatedBase, makeStandingBase } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import { on, SIDES, v } from '@/reboot/workout/studio3d/animations/builders/push/shared';

export type PressBase =
  | 'stand'
  | 'heels_together'
  | 'stagger'
  | 'bench'
  | 'bench_back'
  | 'half_kneel'
  | 'tall_kneel'
  | 'floor'
  | 'deep_squat';

/** Body position for upright presses. `lean` tips the trunk forward from the hips, in radians. */
export function makePressBase(
  eq: EquipmentSet,
  base: PressBase,
  { lean = 0, dip = 0 }: { lean?: number; dip?: number } = {},
): RigPose {
  if (base === 'bench_back') {
    eq.inclineBench.visible = true;
    eq.setInclineBenchAngle('upright');
    return makeSeatedBase(0.565, 0.12, -0.26, 0.62, 0.25);
  }
  if (base === 'bench') {
    eq.flatBench.visible = true;
    eq.flatBench.position.set(0, 0, -0.3);
    return makeSeatedBase(0.53, 0.06, 0.03 + lean, 0.5, 0.22);
  }
  if (base === 'floor') {
    eq.floorMat.visible = true;
    const pose = makeSeatedBase(0.12, -0.14, 0, 0.62, 0.32);
    for (const side of SIDES) {
      pose[`foot${side}`].copy(on(side, v(0.32, 0.04, 0.62)));
      pose[`kneePole${side}`].copy(on(side, v(0.2, 1, 0))).normalize();
      pose[`footForward${side}`] = on(side, v(0.2, 0.95, 0.2)).normalize();
    }
    return pose;
  }
  if (base === 'half_kneel' || base === 'tall_kneel') {
    eq.floorMat.visible = true;
    const pose = makeStandingBase(0.485, lean, 0.14);
    for (const side of SIDES) {
      if (base === 'half_kneel' && side === 'L') {
        pose.footL.set(0.17, 0.024, 0.4);
        pose.kneePoleL.set(0.1, 0.35, 0.93).normalize();
        pose.footForwardL = v(0, 0, 1);
        continue;
      }
      // Shin along the mat, toes tucked under
      pose[`foot${side}`].copy(on(side, v(0.13, 0.15, -0.4)));
      pose[`kneePole${side}`].copy(on(side, v(0.03, -0.9, 0.42))).normalize();
      pose[`footForward${side}`] = v(0, -0.82, 0.57).normalize();
    }
    return pose;
  }
  if (base === 'deep_squat') {
    const pose = makeStandingBase(0.37, 0.2 + lean, 0.21);
    for (const p of [pose.pelvis, pose.ribcage, pose.head]) p.z -= 0.17;
    for (const side of SIDES) {
      pose[`foot${side}`].copy(on(side, v(0.22, 0, 0)));
      pose[`footForward${side}`] = on(side, v(0.45, 0, 0.9)).normalize();
      pose[`kneePole${side}`].copy(on(side, v(0.5, 0.25, 0.85))).normalize();
    }
    return pose;
  }
  const half = base === 'heels_together' ? 0.075 : 0.17;
  const pose = makeStandingBase(0.88 - dip, lean, half);
  if (base === 'heels_together') {
    pose.footForwardL = v(0.4, 0, 0.92).normalize();
    pose.footForwardR = v(-0.4, 0, 0.92).normalize();
  }
  if (dip > 0) {
    pose.kneePoleL.set(0.25, 0.1, 1).normalize();
    pose.kneePoleR.set(-0.25, 0.1, 1).normalize();
  }
  if (base === 'stagger') {
    pose.pelvis.y -= 0.045;
    pose.ribcage.y -= 0.045;
    pose.head.y -= 0.045;
    pose.footL.set(0.14, 0, 0.27);
    pose.footR.set(-0.17, 0.06, -0.21);
    pose.footForwardR = v(-0.15, -0.42, 0.9).normalize();
  }
  return pose;
}
