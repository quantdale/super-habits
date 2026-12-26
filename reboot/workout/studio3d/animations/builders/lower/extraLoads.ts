import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { showOddPart, type OddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import { hangChain, showPressKit } from '@/reboot/workout/studio3d/equipmentProps';
import {
  applyBarGrip,
  applyThumbGrip,
  positionRingsAt,
  positionSegmentBetween,
} from '@/reboot/workout/studio3d/poseHelpers';
import { clampPoseArms } from '@/reboot/workout/studio3d/animations/builders/common';
import {
  carryInHand,
  type HandLoad,
} from '@/reboot/workout/studio3d/animations/builders/core/carries';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  onChest,
  palmOn,
  setHand,
  signOf,
  v,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';

const SIDES = ['L', 'R'] as const;

/** One weight per hand. `side` picks the hand for the first of a pair that differs. */
const HAND_LOADS = {
  up_kettlebell: ['up_kettlebell', 'out'],
  up_kettlebells: ['up_kettlebell', 'up_kettlebell'],
  up_dumbbell: ['up_dumbbell', 'out'],
  up_dumbbells: ['up_dumbbell', 'up_dumbbell'],
  up_bottoms_up: ['up_bottoms_up', 'out'],
  rack_bottoms_up: ['rack_bottoms_up', 'out'],
  rack_dumbbell: ['rack_dumbbell', 'out'],
  hang_one_dumbbell: ['hang_dumbbell', 'free'],
  hang_one_kettlebell: ['hang_kettlebell', 'free'],
} as const satisfies Record<string, readonly [HandLoad | 'out', HandLoad | 'out']>;

export type ExtraLoad =
  | keyof typeof HAND_LOADS
  /** Safety squat bar with its handles in front of the shoulders. */
  | 'ssb'
  /** Cambered bar with the hands on its long drops. */
  | 'drop_bar'
  /** One plate held overhead in both hands. */
  | 'up_plate'
  | 'crossed_arms'
  | 'hands_on_quads'
  /** Forearms level and close together, as on aero bars. */
  | 'hoods'
  /** Fists together ahead of the chin. */
  | 'tuck'
  /** Arms held out to both sides for balance. */
  | 'arms_out'
  /** Backpack, with both hands on its shoulder straps. */
  | 'pack'
  /** Hands stacked on the breastbone. */
  | 'prayer';

/** Turns an object drawn in the chest's space onto the chest. */
export function wearOnChest(pose: RigPose, part: THREE.Object3D) {
  const up = pose.ribcage.clone().sub(pose.pelvis).normalize();
  const left = pose.torsoRight.clone().negate().normalize();
  const front = left.clone().cross(up).normalize();
  part.position.copy(pose.ribcage);
  part.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(left, up, front));
}

export function wearPart(
  eq: EquipmentSet,
  pose: RigPose,
  part: OddPart & ('pack' | 'vest' | 'ssb'),
) {
  wearOnChest(pose, showOddPart(eq, part));
}

export function applyExtraLoad(eq: EquipmentSet, pose: RigPose, load: ExtraLoad, side: Side) {
  const both = (x: number, up: number, forward: number, elbow: [number, number, number]) => {
    for (const each of SIDES) {
      const s = signOf(each);
      setHand(pose, each, onChest(pose, s * x, up, forward), v(s * elbow[0], elbow[1], elbow[2]));
    }
  };
  if (load in HAND_LOADS) {
    const [held, rest] = HAND_LOADS[load as keyof typeof HAND_LOADS];
    for (const each of SIDES) {
      const what = each === side ? held : rest;
      const s = signOf(each);
      if (what !== 'out') carryInHand(eq, pose, each, what, 0);
      else {
        setHand(pose, each, onChest(pose, s * 0.62, -0.08, 0.14), v(s * 0.2, -0.7, -0.6));
        pose[`handPosture${each}`] = 'neutral';
      }
    }
    return;
  }
  switch (load) {
    case 'ssb':
      wearPart(eq, pose, 'ssb');
      both(0.13, 0.036, 0.285, [0.4, -1, 0.05]);
      applyThumbGrip(pose, pose.torsoForward.clone().negate(), pose.torsoForward.clone().negate());
      break;
    case 'drop_bar': {
      const shaft = onChest(pose, 0, 0.05, -0.097);
      showOddPart(eq, 'dropBar').position.copy(shaft);
      for (const each of SIDES) {
        const s = signOf(each);
        setHand(pose, each, shaft.clone().add(v(s * 0.49, -0.2, 0)), v(s * 0.4, -0.7, -0.7));
      }
      applyThumbGrip(pose, v(0, 1, 0), v(0, 1, 0));
      break;
    }
    case 'up_plate': {
      for (const each of SIDES) {
        const s = signOf(each);
        const shoulder = onChest(pose, s * 0.196, -0.022, 0);
        setHand(pose, each, shoulder.add(v(-s * 0.015, 0.515, 0.03)), v(s * 0.8, -0.2, 0.4));
      }
      clampPoseArms(pose);
      const { root } = eq.use('weightPlate');
      root.position.copy(pose.handL).lerp(pose.handR, 0.5);
      root.scale.setScalar(0.9);
      applyThumbGrip(pose, v(0, 1, 0), v(0, 1, 0));
      break;
    }
    case 'crossed_arms':
      for (const each of SIDES) {
        const s = signOf(each);
        setHand(
          pose,
          each,
          onChest(pose, -s * 0.13, 0.005 + s * 0.03, 0.16 + s * 0.03),
          v(s * 0.7, -0.7, 0.2),
        );
        pose[`handPosture${each}`] = 'fist';
      }
      break;
    case 'pack':
      wearPart(eq, pose, 'pack');
      both(0.135, -0.09, 0.165, [0.5, -1, -0.1]);
      pose.handPostureL = pose.handPostureR = 'fist';
      break;
    case 'prayer':
      both(0.03, -0.03, 0.22, [0.8, -0.6, 0.1]);
      pose.handPostureL = pose.handPostureR = 'fist';
      break;
    case 'hoods':
      both(0.09, -0.12, 0.42, [0.2, -1, 0]);
      pose.handPostureL = pose.handPostureR = 'fist';
      break;
    case 'tuck':
      both(0.05, 0.16, 0.34, [0.1, -1, 0.5]);
      pose.handPostureL = pose.handPostureR = 'fist';
      break;
    case 'arms_out':
      both(0.58, -0.1, 0.12, [0.1, -0.9, -0.3]);
      pose.handPostureL = pose.handPostureR = 'neutral';
      break;
    case 'hands_on_quads':
      for (const each of SIDES) {
        const s = signOf(each);
        const hip = pose.pelvis.clone().add(v(s * 0.1, -0.03, 0));
        const knee = hip
          .clone()
          .lerp(pose[`foot${each}`].clone().add(v(0, 0.06, 0)), 0.5)
          .addScaledVector(pose[`kneePole${each}`], 0.16);
        setHand(
          pose,
          each,
          hip.lerp(knee, 0.75).add(v(s * 0.02, 0.085, 0.02)),
          v(s * 0.8, -0.1, -0.5),
        );
        pose[`handPosture${each}`] = 'fist';
      }
      break;
  }
}

/** What the hands rest on for balance. */
export type Support = 'chair' | 'counter' | 'rail' | 'straps';

/** Height and distance ahead of the ankles at which each support is held. */
const SUPPORT = {
  chair: { x: 0.15, y: 0.962, z: 0.44 },
  counter: { x: 0.17, y: 0.938, z: 0.47 },
  rail: { x: 0.24, y: 1.04, z: 0.47 },
  straps: { x: 0.17, y: 1.06, z: 0.5 },
} as const;

/** Rests the hands (or only `one`) on something fixed in front of, or beside, the figure. */
export function holdSupport(
  eq: EquipmentSet,
  pose: RigPose,
  kind: Support,
  o: { one?: Side; y?: number; z?: number; x?: number } = {},
) {
  const at = { ...SUPPORT[kind], ...o };
  for (const side of o.one ? [o.one] : SIDES) {
    const s = signOf(side);
    const hand = v(s * at.x, at.y, at.z);
    if (kind === 'rail' || kind === 'straps') setHand(pose, side, hand, v(s * 0.35, -0.9, -0.3));
    else palmOn(pose, side, hand, v(0, 0, 1), v(0, 1, 0), v(s * 0.4, -0.9, -0.3));
  }
  switch (kind) {
    case 'chair':
      showOddPart(eq, 'chair').position.set(o.one ? signOf(o.one) * at.x : 0, 0, at.z + 0.2);
      break;
    case 'counter':
      showOddPart(eq, 'counter').position.z = at.z - 0.06;
      break;
    case 'rail': {
      const kit = showPressKit(eq.use('pressKit'), ['barStand']);
      kit.barStand.position.set(0, 0, at.z);
      kit.lowBar.position.y = at.y;
      applyBarGrip(pose, 'pronated');
      break;
    }
    case 'straps': {
      const rings = eq.use('gymRings');
      rings.root.position.z = at.z;
      positionRingsAt(rings, v(at.x, at.y, 0), v(-at.x, at.y, 0));
      applyThumbGrip(pose, v(-1, 0, 0), v(1, 0, 0));
      break;
    }
  }
}

/** One hand on the top of an upright dowel that stands on the floor. */
export function holdStaff(eq: EquipmentSet, pose: RigPose, side: Side, at: THREE.Vector3) {
  setHand(pose, side, at, v(signOf(side) * 0.5, -0.8, -0.3));
  const { root } = eq.use('mobilityDowel');
  root.quaternion.setFromUnitVectors(v(1, 0, 0), v(0, 1, 0));
  root.position.set(at.x, 0.76, at.z);
  pose[`handGripAxis${side}`] = v(0, signOf(side), 0);
}

/** Chains hang from both bar ends and pile up on the floor as the bar comes down. */
export function chainsFromBar(eq: EquipmentSet, bar: THREE.Vector3, floorY = 0) {
  const kit = showPressKit(eq.use('pressKit'), []);
  hangChain(kit.chainL, v(0.585, bar.y - 0.02, bar.z), floorY);
  hangChain(kit.chainR, v(-0.585, bar.y - 0.02, bar.z), floorY);
}

/** Bands from the top of a power rack down to both bar ends, which carry part of the load. */
export function bandsFromAbove(eq: EquipmentSet, bar: THREE.Vector3, z = 0) {
  const kit = showPressKit(eq.use('pressKit'), ['rack']);
  kit.rack.position.z = z;
  kit.pins.position.y = 0.5;
  const { segments } = eq.use('resistanceBand');
  [1, -1].forEach((s, i) => {
    positionSegmentBetween(segments[i], v(s * 0.57, 2.08, z), v(s * 0.52, bar.y, bar.z));
  });
}
