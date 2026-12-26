import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { showPressArmKit } from '@/reboot/workout/studio3d/equipmentPressArmProps';
import { keyframes, type ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  makePressBase,
  type PressBase,
} from '@/reboot/workout/studio3d/animations/builders/push/bases';
import {
  ARM_REACH,
  armAtSide,
  breath,
  holdMaceLevel,
  lockedAlong,
  mix,
  on,
  plantHand,
  shoulderAt,
  SIDES,
  v,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/push/shared';

export type FrontLoadPushSpec = {
  kind: 'front_load';
  base: Extract<PressBase, 'stand' | 'stagger' | 'half_kneel' | 'tall_kneel' | 'floor'>;
  /** `door` holds one forearm against a door frame. */
  load: 'sandbag' | 'mace' | 'plate' | 'ball' | 'door';
  /** Sends the weight shift from the back foot into the press. */
  punch?: boolean;
  /**
   * How a ball leaves for the wall: from the chest with both hands, with the right hand only, or
   * out of a sideways turn (`shot`); `block` adds a stride onto a straight front leg.
   */
  throw?: 'chest' | 'one_arm' | 'shot' | 'block';
};

const BALL = 0.145;
/** Moments in a throw: end of the wind-up, release, wall contact, catch, settled. */
const COCKED = 0.2;
const RELEASE = 0.36;
const WALL = 0.48;
const CATCH = 0.64;
const SETTLED = 0.88;

/** Presses with the weight held in front of the chest, and ball throws at a wall. */
export function createFrontLoadPushEvaluator(spec: FrontLoadPushSpec): ExerciseEvaluator {
  const { base, load } = spec;
  if (load === 'door') return holdDoorFrame;
  if (spec.throw === 'shot' || spec.throw === 'block') return rotationalThrow(spec.throw);
  if (spec.throw) return straightThrow(base, spec.throw);

  return ({ eq, depth, phaseIndex, cycle01 }) => {
    const press = 1 - depth;
    const pose = makePressBase(eq, base, { lean: 0.03 + (spec.punch ? 0.1 * press : 0) });
    if (spec.punch) shiftTrunk(pose, mix(-0.07, 0.05, press));
    const width = load === 'plate' ? 0.032 : load === 'mace' ? 0.21 : 0.25;
    for (const side of SIDES) {
      pose[`shoulderProtract${side}`] = mix(-0.01, 0.03, press);
      const s = shoulderAt(pose, side);
      const near = load === 'sandbag' ? 0.29 : load === 'plate' ? 0.32 : 0.19;
      const flat = Math.abs(s.x) - width;
      const far = Math.sqrt(ARM_REACH ** 2 - flat ** 2 - 0.1 ** 2) - 0.004;
      pose[`hand${side}`].copy(on(side, v(width, s.y - 0.1, s.z + mix(near, far, press))));
      pose[`elbowPole${side}`].copy(on(side, v(0.72, -0.68, -0.1))).normalize();
    }
    if (load === 'mace') holdMaceLevel(eq, pose);
    else if (load === 'plate') holdPlate(eq, pose);
    else holdBag(eq, pose);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  };
}

/** Slides the trunk over planted feet. */
function shiftTrunk(pose: RigPose, by: number) {
  for (const p of [pose.pelvis, pose.ribcage, pose.head]) p.z += by;
}

function holdPlate(eq: EquipmentSet, pose: RigPose) {
  const plate = eq.use('weightPlate').root;
  plate.rotation.y = Math.PI / 2;
  plate.position.copy(pose.handL).setX(0);
  for (const side of SIDES) {
    const at = pose[`hand${side}`].clone();
    plantHand(pose, side, at, on(side, v(1, 0, 0)), v(0, 0.35, 0.94));
  }
}

/** Squeezes the sandbag from both ends. */
function holdBag(eq: EquipmentSet, pose: RigPose) {
  const bag = eq.use('sandbag').root;
  bag.scale.setScalar(0.85);
  bag.position.set(0, pose.handL.y + 0.02, pose.handL.z + 0.045);
  for (const side of SIDES) {
    const at = pose[`hand${side}`].clone();
    plantHand(pose, side, at, on(side, v(0.95, 0, -0.3)), on(side, v(0.3, 0, 0.95)));
  }
}

function placeWall(eq: EquipmentSet, face: number) {
  const wall = eq.use('studioWall').root;
  wall.rotation.y = Math.PI;
  wall.position.set(0, 0, face - 0.395);
}

const inHand = (cycle01: number) => cycle01 < RELEASE || cycle01 >= CATCH;

/** The ball between leaving the hands and coming back to them. */
function flight(cycle01: number, from: THREE.Vector3, wall: THREE.Vector3, back: THREE.Vector3) {
  if (cycle01 < WALL) return from.clone().lerp(wall, (cycle01 - RELEASE) / (WALL - RELEASE));
  const t = (cycle01 - WALL) / (CATCH - WALL);
  const at = wall.clone().lerp(back, t);
  at.y += 0.05 * Math.sin(t * Math.PI);
  return at;
}

const throwPhase = (cycle01: number): Phase =>
  cycle01 < COCKED ? 0 : cycle01 < RELEASE ? 1 : cycle01 < CATCH ? 2 : 3;

function straightThrow(
  base: FrontLoadPushSpec['base'],
  style: 'chest' | 'one_arm',
): ExerciseEvaluator {
  const face = 1.5;
  const lane = style === 'one_arm' ? -0.11 : 0;

  /** The body, and the ball while it is in the hands, at one moment. */
  const moment = (eq: EquipmentSet, cycle01: number) => {
    const reach = keyframes(cycle01, [
      [0, 0.12],
      [COCKED, 0],
      [RELEASE, 1],
      [0.46, 0.97],
      [CATCH, 0.8],
      [SETTLED, 0.12],
    ]);
    const pose = makePressBase(eq, base, { lean: 0.02 + 0.06 * reach });
    if (base === 'stagger') shiftTrunk(pose, mix(-0.06, 0.06, reach));
    else if (base !== 'floor') shiftTrunk(pose, 0.02 * reach);
    const { y, z } = pose.ribcage;
    const at = v(lane, mix(y - 0.01, y + 0.05, reach), z + mix(0.33, 0.6, reach));
    return { pose, reach, at };
  };

  return ({ eq, cycle01 }) => {
    const { pose, reach, at } = moment(eq, cycle01);
    placeWall(eq, face);
    const release = moment(eq, RELEASE).at;
    const ball = eq.use('medicineBall').root;
    ball.position.copy(
      inHand(cycle01)
        ? at
        : flight(cycle01, release, v(lane, release.y - 0.04, face - BALL), moment(eq, CATCH).at),
    );
    // The right hand works alone from the wind-up until the catch
    const alone =
      style === 'one_arm'
        ? keyframes(cycle01, [
            [0, 0],
            [COCKED, 0.2],
            [RELEASE - 0.03, 1],
            [0.5, 1],
            [CATCH, 0],
          ])
        : 0;
    for (const side of SIDES) {
      pose[`shoulderProtract${side}`] = 0.03 * reach;
      const behind = style === 'one_arm' && side === 'R' ? alone : 0;
      const normal = on(side, v(0.86, 0, -0.5))
        .lerp(v(0, -0.12, -1), behind)
        .normalize();
      const hand = at.clone().addScaledVector(normal, BALL + 0.02);
      const fingers = on(side, v(0.15, 0.75, 0.6));
      fingers.addScaledVector(normal, -fingers.dot(normal));
      plantHand(pose, side, hand, normal, fingers);
      pose[`elbowPole${side}`].copy(on(side, v(0.8, -0.55, -0.2))).normalize();
    }
    // The guiding hand drops back to the ribs
    if (alone > 0) pose.handL.lerp(shoulderAt(pose, 'L').add(v(0.12, -0.3, 0.12)), alone);
    return { pose, phaseIndex: throwPhase(cycle01), contraction01: reach, cycle01 };
  };
}

/** Axes of a trunk part turned to `yaw`: 0 faces the wall, negative turns to the right. */
function facing(yaw: number) {
  return {
    forward: v(Math.sin(yaw), 0, Math.cos(yaw)),
    right: v(-Math.cos(yaw), 0, Math.sin(yaw)),
  };
}

/** Side-on to the wall: the back foot pivots, the hips open first and the right arm follows. */
function rotationalThrow(style: 'shot' | 'block'): ExerciseEvaluator {
  const face = 1.6;
  const block = style === 'block';

  const moment = (eq: EquipmentSet, cycle01: number) => {
    const reach = keyframes(cycle01, [
      [0, 0],
      [0.26, 0],
      [RELEASE, 1],
      [0.48, 1],
      [CATCH, 0.75],
      [SETTLED, 0],
    ]);
    const hips = facing(
      keyframes(cycle01, [
        [0, -1.35],
        [COCKED, -1.6],
        [RELEASE - 0.02, -0.2],
        [0.5, -0.12],
        [CATCH, -0.35],
        [0.95, -1.35],
      ]),
    );
    const chest = facing(
      keyframes(cycle01, [
        [0, -1.4],
        [COCKED, -1.85],
        [0.26, -1.6],
        [RELEASE, 0.12],
        [0.5, 0.15],
        [CATCH, -0.25],
        [0.95, -1.4],
      ]),
    );
    const travel = keyframes(cycle01, [
      [0, block ? -0.12 : -0.03],
      [COCKED, block ? -0.02 : -0.1],
      [RELEASE, block ? 0.12 : 0.1],
      [0.5, block ? 0.12 : 0.1],
      [CATCH, 0.03],
      [0.95, block ? -0.12 : -0.03],
    ]);
    // With a block, the front leg bends on landing and then straightens hard against the floor
    const [idle, loaded, driven, caught] = block ? [0.02, 0.09, 0, 0.06] : [0.05, 0.09, 0.03, 0.09];
    const sink = keyframes(cycle01, [
      [0, idle],
      [COCKED, loaded],
      [RELEASE, driven],
      [0.5, driven],
      [CATCH, caught],
      [0.95, idle],
    ]);
    const pose = makePressBase(eq, 'stand');
    const lean = 0.05 + 0.1 * reach;
    const up = v(0, Math.cos(lean), Math.sin(lean));
    pose.pelvis.set(0, (block ? 0.86 : 0.88) - sink, travel);
    pose.ribcage.copy(pose.pelvis).addScaledVector(up, 0.44);
    pose.head.copy(pose.pelvis).addScaledVector(up, 0.64);
    pose.pelvisForward = hips.forward;
    pose.pelvisRight = hips.right;
    pose.torsoForward.copy(chest.forward);
    pose.torsoRight.copy(chest.right);
    pose.headForward = v(-0.12, 0, 1).normalize();
    placeFeet(pose, cycle01);

    pose.shoulderProtractR = 0.04 * reach;
    const palm = v(0, -0.1, -1).normalize();
    const near = shoulderAt(pose, 'R')
      .addScaledVector(chest.forward, 0.27)
      .add(v(0, -0.02, 0));
    const far = lockedAlong(pose, 'R', v(-0.12, 0.1, 1)).addScaledVector(palm, -(BALL + 0.02));
    return { pose, reach, chest, palm, at: near.lerp(far, reach) };
  };

  const placeFeet = (pose: RigPose, cycle01: number) => {
    const back = 0.72;
    const step = cycle01 < COCKED ? cycle01 / COCKED : (cycle01 - back) / (0.95 - back);
    const stride = keyframes(cycle01, [
      [0, 0.06],
      [COCKED, 0.42],
      [back, 0.42],
      [0.95, 0.06],
    ]);
    const lift = step > 0 && step < 1 ? 0.06 * Math.sin(Math.PI * step) : 0;
    pose.footL.set(0.05, block ? lift : 0, block ? stride : 0.29);
    pose.footForwardL = facing(-0.75).forward;
    pose.kneePoleL.copy(facing(-0.6).forward).setY(0.15).normalize();
    // The back foot turns on its ball as the heel comes up
    const pivot = facing(
      keyframes(cycle01, [
        [0, -1.45],
        [0.22, -1.5],
        [RELEASE, -0.3],
        [0.5, -0.25],
        [CATCH, -0.5],
        [0.95, -1.45],
      ]),
    ).forward;
    const heel = keyframes(cycle01, [
      [0, 0],
      [0.22, 0],
      [RELEASE, 1],
      [0.5, 1],
      [CATCH, 0.7],
      [0.9, 0],
    ]);
    pose.footR.set(-0.03, 0.055 * heel, -0.3);
    pose.kneePoleR.copy(pivot).setY(0.1).normalize();
    pose.footForwardR = pivot.setY(-0.5 * heel).normalize();
  };

  return ({ eq, cycle01 }) => {
    const { pose, reach, chest, palm, at } = moment(eq, cycle01);
    placeWall(eq, face);
    const release = moment(eq, RELEASE).at;
    eq.use('medicineBall').root.position.copy(
      inHand(cycle01)
        ? at
        : flight(
            cycle01,
            release,
            v(release.x + 0.03, release.y, face - BALL),
            moment(eq, CATCH).at,
          ),
    );
    // The right palm backs the ball; the left hand steadies the front of it until the drive
    const back = chest.right
      .clone()
      .multiplyScalar(0.75)
      .addScaledVector(chest.forward, -0.65)
      .lerp(palm, reach)
      .normalize();
    const upAcross = (normal: THREE.Vector3) => v(0, 1, 0).addScaledVector(normal, -normal.y);
    plantHand(pose, 'R', at.clone().addScaledVector(back, BALL + 0.02), back, upAcross(back));
    pose.elbowPoleR
      .copy(chest.right)
      .addScaledVector(chest.forward, -0.6)
      .add(v(0, -0.25, 0))
      .normalize();
    const guide = keyframes(cycle01, [
      [0, 1],
      [0.25, 1],
      [0.33, 0],
      [0.54, 0],
      [CATCH, 1],
    ]);
    const front = chest.right
      .clone()
      .multiplyScalar(-0.85)
      .addScaledVector(chest.forward, 0.5)
      .normalize();
    const tucked = shoulderAt(pose, 'L')
      .add(v(0, -0.3, 0))
      .addScaledVector(chest.forward, 0.16);
    const support = at.clone().addScaledVector(front, BALL + 0.02);
    plantHand(pose, 'L', tucked.lerp(support, guide), front, upAcross(front));
    pose.elbowPoleL
      .copy(chest.right)
      .multiplyScalar(-0.7)
      .add(v(0, -0.7, 0))
      .normalize();
    return { pose, phaseIndex: throwPhase(cycle01), contraction01: reach, cycle01 };
  };
}

/** Right forearm flat against a door frame, pressing forward without moving it. */
const holdDoorFrame: ExerciseEvaluator = ({ eq, phaseIndex, cycle01 }) => {
  const pose = makePressBase(eq, 'stagger', { lean: 0.02 });
  pose.ribcage.z += 0.004 * breath(cycle01);
  const kit = showPressArmKit(eq.use('pressArmKit'), ['doorFrame']);
  const s = shoulderAt(pose, 'R');
  // Upper arm 60 degrees out from the side, forearm upright behind the jamb
  const elbow = s.clone().add(v(-0.235, -0.135, 0.03));
  const hand = elbow.clone().add(v(-0.012, 0.255, 0.012));
  kit.doorFrame.position.set(0, 0, hand.z + 0.115);
  plantHand(pose, 'R', hand, v(0, 0, -1), v(0, 1, 0));
  pose.elbowPoleR.copy(elbow).sub(s.clone().lerp(hand, 0.5)).normalize();
  armAtSide(pose, 'L');
  return { pose, phaseIndex, contraction01: 0.75, cycle01 };
};
