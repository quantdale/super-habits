import * as THREE from 'three';
import { LANDMINE_YOKE_GRIP, type LandmineProp } from '@/reboot/workout/studio3d/equipmentProps';
import { positionLandmineTo, type ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import { legDriveWaves } from '@/reboot/workout/studio3d/animations/builders/push/overhead';
import {
  makePressBase,
  type PressBase,
} from '@/reboot/workout/studio3d/animations/builders/push/bases';
import {
  ARM_REACH,
  armAtSide,
  handOnHip,
  mix,
  on,
  plantHand,
  shoulderAt,
  SIDES,
  v,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/push/shared';

export type LandminePushSpec = {
  kind: 'landmine';
  base: PressBase;
  /** `one` presses the sleeve with the right hand, `two` cups it, `yoke` uses the wide handle. */
  hands: 'one' | 'two' | 'yoke' | 'one_yoke';
  /** Where the press starts: from the front of the shoulder or lower, against the chest. */
  from?: 'shoulder' | 'chest';
  /** Forward lean of the trunk, in radians. */
  lean?: number;
  /** Bar beside the working shoulder and the arm pressing slightly inward. */
  offset?: boolean;
  /** Turns the hips and chest into the press. */
  rotate?: boolean;
  /** Steps the left foot forward into every press. */
  step?: boolean;
  /** Dips and drives with the legs. */
  drive?: boolean;
  /** Stands further out on a longer lever, so the handles rise almost straight up. */
  longLever?: boolean;
};

/** The bar is lengthened so its arc rises as steeply as a full-size barbell's. */
const SCALE = 1.16;
/** Hand position along the bar, from the pivot. */
const SLEEVE = 1.58;
const YOKE_BAR = 0.86;
/** Where the yoke's crossbar meets the bar. */
const YOKE_ROOT = 1.62;

/** Sets the bar from a floor pivot at (0, pivotZ) so that `reach` metres up the bar sits at `at`. */
function aimBar(lm: LandmineProp, pivotZ: number, at: THREE.Vector3) {
  const turn = Math.atan2(at.x, at.z - pivotZ);
  lm.root.rotation.y = turn;
  lm.root.scale.setScalar(SCALE);
  const base = lm.basePos
    .clone()
    .multiplyScalar(SCALE)
    .applyAxisAngle(v(0, 1, 0), turn);
  lm.root.position.set(-base.x, 0, pivotZ - base.z);
  lm.root.updateMatrixWorld(true);
  positionLandmineTo(lm, lm.root.worldToLocal(at.clone()));
  lm.root.updateMatrixWorld(true);
}

export function createLandminePushEvaluator(spec: LandminePushSpec): ExerciseEvaluator {
  const { base, from = 'shoulder' } = spec;
  const yoke = spec.hands === 'yoke' || spec.hands === 'one_yoke';
  const hands = spec.hands === 'one_yoke' ? 'yoke' : spec.hands;
  const lone = spec.hands === 'one' || spec.hands === 'one_yoke';
  const yokeBar = spec.longLever ? 1.5 : YOKE_BAR;
  // The yoke keeps its own proportions on a longer bar, bolted to the same end of it
  const squash = YOKE_BAR / yokeBar;
  const gripZ = YOKE_ROOT + (LANDMINE_YOKE_GRIP.z - YOKE_ROOT) * squash;
  const barReach = (yoke ? gripZ * yokeBar : SLEEVE) * SCALE;

  const makeBody = (press: number, dip = 0): RigPose => {
    const pose = makePressBase(eqRef!, base, { lean: (spec.lean ?? 0) + 0.07 * press, dip });
    if (spec.step) stepIn(pose, press);
    if (spec.rotate) turnBody(pose, press);
    const working: Side[] = lone ? ['R'] : ['L', 'R'];
    for (const side of working) {
      pose[`shoulderLift${side}`] = 0.03 * press;
      pose[`shoulderProtract${side}`] = 0.035 * press;
    }
    return pose;
  };

  let eqRef: Parameters<ExerciseEvaluator>[0]['eq'] | undefined;
  let arc: { pivotZ: number; low: number; high: number } | undefined;

  /** Hand height for a point on the bar's arc, and the matching distance from the pivot. */
  const onArc = (height: number, pivotZ: number, x: number) => {
    const rise = height - 0.08 * SCALE;
    return v(x, height, pivotZ - Math.sqrt(barReach ** 2 - rise ** 2 - x ** 2));
  };
  const handX = (press: number) => {
    if (hands !== 'one') return 0;
    const start = spec.offset ? 0.27 : 0.21;
    return -mix(start, spec.offset ? 0.17 : 0.12, press);
  };

  const measure = () => {
    if (arc) return arc;
    const start = makeBody(0);
    const s = shoulderAt(start, 'R');
    const low = from === 'chest' ? s.y - 0.13 : s.y - 0.02;
    const startZ = s.z + (from === 'chest' ? 0.25 : 0.23);
    const rise = low - 0.08 * SCALE;
    const pivotZ = startZ + Math.sqrt(barReach ** 2 - rise ** 2 - handX(0) ** 2);
    // Follow the arc up until the arm is straight
    const end = makeBody(1);
    const shoulder = shoulderAt(end, 'R');
    const spread = hands === 'yoke' ? LANDMINE_YOKE_GRIP.x * SCALE : hands === 'two' ? 0.05 : 0;
    let high = low;
    while (high < low + 0.6) {
      const at = onArc(high + 0.004, pivotZ, handX(1));
      at.x -= spread;
      if (at.distanceTo(shoulder) > ARM_REACH) break;
      high += 0.004;
    }
    arc = { pivotZ, low, high };
    return arc;
  };

  return ({ eq, depth, phaseIndex: tempoPhase, cycle01 }) => {
    eqRef = eq;
    const legs = spec.drive ? legDriveWaves(cycle01, false) : undefined;
    const press = legs ? legs.press : 1 - depth;
    const phaseIndex = legs ? legs.phase : tempoPhase;
    const { pivotZ, low, high } = measure();
    const sink = legs ? legs.dip * 0.1 : 0;
    const pose = makeBody(press, sink);
    const lm = eq.use('landmine');
    lm.yoke.visible = hands === 'yoke';
    lm.bar.scale.z = yoke ? yokeBar : 1;
    // Keeps the handle its own size on a stretched bar
    lm.yoke.scale.z = yoke ? squash : 1;
    lm.yoke.position.z = yoke ? YOKE_ROOT * (1 - squash) : 0;
    // The bar sinks with the shoulders in the dip
    const at = onArc(mix(low - sink, high, press), pivotZ, handX(press));
    aimBar(lm, pivotZ, at);
    const barUp = v(0, 0, 1).transformDirection(lm.bar.matrixWorld);

    if (hands === 'one') {
      // Fist round the end of the sleeve, thumb toward the shoulder
      pose.handR.copy(at);
      pose.handGripAxisR = barUp;
      if (spec.rotate) pose.elbowPoleR.set(-0.75, -0.65, -0.35).normalize();
      else pose.elbowPoleR.set(-0.32, -0.9, mix(-0.1, 0.25, press)).normalize();
      if (base === 'stand' || base === 'stagger') armAtSide(pose, 'L');
      else handOnHip(pose, 'L');
    } else if (hands === 'yoke') {
      for (const side of SIDES) {
        pose[`hand${side}`]
          .copy(on(side, v(LANDMINE_YOKE_GRIP.x, 0, gripZ)))
          .applyMatrix4(lm.bar.matrixWorld);
        pose[`elbowPole${side}`].copy(on(side, v(0.45, -0.85, -0.1))).normalize();
      }
      // The bar runs back toward the lifter, so world right and left swap over
      if (pose.handL.x < 0) [pose.handL, pose.handR] = [pose.handR, pose.handL];
      pose.handGripAxisL = v(1, 0, 0);
      pose.handGripAxisR = v(1, 0, 0);
      if (lone) {
        pose.handGripAxisL = undefined;
        handOnHip(pose, 'L');
      }
    } else {
      // Both palms wrap the end of the sleeve
      const fingers = barUp
        .clone()
        .negate()
        .addScaledVector(v(0, 1, 0), 1.1)
        .normalize();
      for (const side of SIDES) {
        plantHand(
          pose,
          side,
          at.clone().add(on(side, v(0.036, 0, 0))),
          on(side, v(1, 0, 0)),
          fingers,
        );
        pose[`elbowPole${side}`].copy(on(side, v(0.62, -0.75, -0.1))).normalize();
      }
    }
    return { pose, phaseIndex, contraction01: press, cycle01 };
  };
}

/** Weight on the back foot at the shoulder, then a step onto the left foot with the punch. */
function stepIn(pose: RigPose, press: number) {
  for (const p of [pose.pelvis, pose.ribcage, pose.head]) p.z += mix(-0.1, 0.07, press);
  pose.footL.z = mix(0.02, 0.3, press);
  pose.footL.y = 0.05 * Math.sin(press * Math.PI);
}

/** Coiled over the back hip at the start, chest and back heel turned through at the finish. */
function turnBody(pose: RigPose, press: number) {
  const turn = (angle: number) => ({
    forward: v(Math.sin(angle), 0, Math.cos(angle)),
    right: v(-Math.cos(angle), 0, Math.sin(angle)),
  });
  // A positive angle turns toward the left; the right shoulder starts back
  const hips = turn(mix(-0.55, 0.12, press));
  const chest = turn(mix(-0.85, 0.32, press));
  pose.pelvisForward = hips.forward;
  pose.pelvisRight = hips.right;
  const lean = pose.torsoForward.y;
  pose.torsoForward.copy(chest.forward).setY(lean).normalize();
  pose.torsoRight.copy(chest.right);
  pose.headForward = v(0, 0, 1);
  const shift = mix(-0.07, 0.05, press);
  for (const p of [pose.pelvis, pose.ribcage, pose.head]) p.z += shift;
  const pivot = mix(-0.75, -0.1, press);
  pose.footForwardR = v(Math.sin(pivot), -0.42 * press, Math.cos(pivot)).normalize();
  pose.footR.y = mix(0, 0.045, press);
  pose.kneePoleR.set(Math.sin(pivot) - 0.1, 0.1, Math.cos(pivot)).normalize();
}
