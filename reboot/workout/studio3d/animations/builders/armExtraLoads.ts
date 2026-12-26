import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  showPressArmKit,
  type PressArmPart,
} from '@/reboot/workout/studio3d/equipmentPressArmProps';
import {
  applyBarGrip,
  positionBandBetween,
  positionBarBetween,
  positionCableDHandle,
  positionCableRope,
  positionCableStrands,
  positionKettlebellAtHand,
  positionRingsAt,
  positionSegmentBetween,
  toTowerLocal,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import type { LoadOptions } from '@/reboot/workout/studio3d/animations/builders/armShoulderKit';
import {
  layStrands,
  wearCrossoverCuffs,
} from '@/reboot/workout/studio3d/animations/builders/push/shared';

/** Loads for arm work that are worn, looped or wrapped instead of simply held. */
export type ExtraLoad =
  /** Wrist cuffs on the crossover cables */
  | 'crossover_cuffs'
  /** A kettlebell hanging on a towel, one tail in each working hand */
  | 'kb_towel'
  /** The ball of a kettlebell resting on both open palms */
  | 'kb_cupped'
  /** A sandbag squeezed between the hands */
  | 'sandbag_sides'
  /** Thick rolling cylinder on a cable */
  | 'cable_thick'
  /** Tapered handle on a cable, wide end at the little finger */
  | 'cable_cone'
  /** Webbing over the backs of the hands, joined to one cable */
  | 'cable_straps'
  /** A loop over the index knuckle of a closed fist */
  | 'cable_knuckle'
  /** A long rope or two clipped together, so the hands can pass the hips */
  | 'cable_long_rope'
  /** An EZ bar on a cable */
  | 'cable_ez'
  /** A wide block squeezed between thumbs and fingers of both hands */
  | 'pinch_block';

const SIDES = ['L', 'R'] as const;
const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type Strand = readonly [THREE.Vector3, THREE.Vector3];

/** Direction the palm faces, from the forearm and the thumb. */
function palmDirection(pose: RigPose, side: Side, thumb: THREE.Vector3): THREE.Vector3 {
  const { forearmDir } = solveArm(pose, side);
  const palm = vec().crossVectors(forearmDir, thumb).normalize();
  return side === 'L' ? palm : palm.negate();
}

/** Opens a hand with nothing to grip; the palm keeps facing where the thumb puts it. */
export function openHand(pose: RigPose, side: Side, thumb: THREE.Vector3) {
  pose[`handPosture${side}`] = 'flat';
  pose[`handForward${side}`] = solveArm(pose, side).forearmDir.clone();
  pose[`handPalmNormal${side}`] = palmDirection(pose, side, thumb).negate();
  pose[`handGripAxis${side}`] = undefined;
}

export function attachExtraLoad(
  eq: EquipmentSet,
  pose: RigPose,
  load: ExtraLoad,
  o: LoadOptions,
  towerFor: (x?: number, z?: number) => THREE.Vector3,
) {
  const active = o.sides[0];
  const { hand, handDir } = solveArm(pose, active);
  const kit = (...parts: PressArmPart[]) => showPressArmKit(eq.use('pressArmKit'), parts);
  const inLine = o.pull[0] === 'front' || o.pull[0] === 'behind';
  const ownPulley = () => towerFor(inLine ? (active === 'L' ? 0.2 : -0.2) : 0, 0.17);

  switch (load) {
    case 'crossover_cuffs':
      wearCrossoverCuffs(eq, pose, o.pull[1], {
        sides: o.sides,
        crossed: o.crossed,
        crossZ: o.crossZ,
      });
      for (const side of o.sides) openHand(pose, side, o.thumbs[side]);
      return;
    case 'kb_towel': {
      const tails = eq.use('clothTails');
      const held = o.sides.map((side) => solveArm(pose, side).hand);
      const top = held[0].clone().lerp(held[held.length - 1], 0.5);
      const half = held[0].distanceTo(top);
      const drop = Math.sqrt(Math.max(0.01, 0.27 ** 2 - half ** 2));
      const handle = top.clone().add(vec(0, -drop, 0));
      eq.kettlebell.visible = true;
      positionKettlebellAtHand(eq.kettlebell, handle, vec(0, 1, 0), vec(0, 0, 1));
      tails.tailL.visible = true;
      tails.tailR.visible = true;
      if (held.length > 1) {
        const up = vec(0, 0.085, 0);
        positionSegmentBetween(tails.tailL, held[0].clone().add(up), handle);
        positionSegmentBetween(tails.tailR, held[1].clone().add(up), handle);
      } else {
        positionSegmentBetween(
          tails.tailL,
          top.clone().add(vec(-0.015, 0.075, 0)),
          handle.clone().add(vec(-0.022, 0, 0)),
        );
        positionSegmentBetween(
          tails.tailR,
          top.clone().add(vec(0.015, 0.075, 0)),
          handle.clone().add(vec(0.022, 0, 0)),
        );
      }
      return;
    }
    case 'kb_cupped': {
      const mid = solveArm(pose, 'L').hand.clone().lerp(solveArm(pose, 'R').hand, 0.5);
      const up = solveArm(pose, 'L').forearmDir.clone().setX(0).multiplyScalar(0.4);
      up.add(vec(0, 1, 0)).normalize();
      eq.kettlebell.visible = true;
      positionKettlebellAtHand(eq.kettlebell, mid.addScaledVector(up, 0.215), up, vec(0, 0, 1));
      return;
    }
    case 'sandbag_sides': {
      const l = solveArm(pose, 'L');
      const mid = l.hand.clone().lerp(solveArm(pose, 'R').hand, 0.5);
      const bag = eq.use('sandbag').root;
      bag.scale.x = (l.hand.x - mid.x - 0.03) / 0.334;
      bag.position.copy(mid).addScaledVector(l.handDir.clone().setX(0).normalize(), 0.04);
      return;
    }
    case 'cable_thick':
    case 'cable_cone': {
      positionCableDHandle(eq, ownPulley(), toTowerLocal(eq, hand));
      const parts = kit(load === 'cable_thick' ? 'thickGrips' : 'coneGrip');
      const grip = load === 'cable_thick' ? parts.thickGripL : parts.coneGrip;
      parts.thickGripR.visible = false;
      grip.position.copy(hand);
      grip.quaternion.setFromUnitVectors(vec(1), o.thumbs[active]);
      return;
    }
    case 'cable_straps': {
      const pulley = towerFor();
      const { straps } = kit('straps');
      const held = o.sides.map((side) => {
        const arm = solveArm(pose, side);
        const back = palmDirection(pose, side, o.thumbs[side]).multiplyScalar(-0.034);
        return {
          back: arm.hand.clone().add(back).addScaledVector(arm.handDir, 0.02),
          tip: arm.hand.clone().addScaledVector(arm.handDir, 0.07),
        };
      });
      const centre = held[0].tip.clone().lerp(held[held.length - 1].tip, 0.5);
      const from = eq.cableTower.localToWorld(pulley.clone());
      const swivel = centre.clone().add(from.sub(centre).setLength(0.16));
      layStrands(
        straps,
        held.flatMap(({ back, tip }): Strand[] => [
          [back, tip],
          [tip, swivel],
        ]),
      );
      positionCableStrands(eq.cableStrands, [pulley, toTowerLocal(eq, swivel)]);
      return;
    }
    case 'cable_long_rope': {
      const pulley = towerFor();
      const [l, r] = SIDES.map((side) => toTowerLocal(eq, solveArm(pose, side).hand));
      const centre = l.clone().lerp(r, 0.5);
      const swivel = centre.clone().add(pulley.clone().sub(centre).setLength(0.44));
      positionCableRope(eq, swivel, l, r);
      positionCableStrands(eq.cableStrands, [pulley, swivel]);
      return;
    }
    case 'cable_ez': {
      const pulley = towerFor();
      const [l, r] = SIDES.map((side) => solveArm(pose, side).hand);
      positionBarBetween(kit('ezHandle').ezHandle, r, l);
      applyBarGrip(pose, o.grip === 'supinated' ? 'supinated' : 'pronated');
      positionCableStrands(eq.cableStrands, [pulley, toTowerLocal(eq, l.clone().lerp(r, 0.5))]);
      return;
    }
    case 'pinch_block': {
      const mid = solveArm(pose, 'L').hand.clone().lerp(solveArm(pose, 'R').hand, 0.5);
      const block = eq.use('yogaBlock').root;
      block.scale.set(1.6, 1, 0.5);
      block.position.copy(mid).add(vec(0, -0.105, 0));
      return;
    }
    case 'cable_knuckle': {
      const pulley = ownPulley();
      const { straps } = kit('straps');
      const thumb = o.thumbs[active];
      const top = hand.clone().addScaledVector(handDir, 0.035).addScaledVector(thumb, 0.045);
      const from = eq.cableTower.localToWorld(pulley.clone());
      const ring = hand.clone().add(from.sub(hand).setLength(0.17));
      const aside = palmDirection(pose, active, thumb).multiplyScalar(0.04);
      const edge = (s: number) =>
        hand.clone().addScaledVector(handDir, 0.05).addScaledVector(aside, s);
      layStrands(straps, [
        [top, edge(1)],
        [top, edge(-1)],
        [edge(1), ring],
        [edge(-1), ring],
      ]);
      positionCableStrands(eq.cableStrands, [pulley, toTowerLocal(eq, ring)]);
      return;
    }
  }
}

/** Runs a band to the back of the hand and round the root of the thumb, never through the palm. */
export function wrapDorsalBand(
  eq: EquipmentSet,
  pose: RigPose,
  side: Side,
  thumb: THREE.Vector3,
  anchor: THREE.Vector3,
) {
  const { hand, handDir } = solveArm(pose, side);
  const back = palmDirection(pose, side, thumb).negate();
  const across = hand.clone().addScaledVector(back, 0.036).addScaledVector(handDir, 0.03);
  positionBandBetween(eq.use('resistanceBand'), [
    anchor,
    across.clone().addScaledVector(thumb, -0.04),
    across.clone().addScaledVector(thumb, 0.045),
    hand.clone().addScaledVector(thumb, 0.055),
  ]);
}

/** Hangs from suspension-trainer handles, or from towels pulled through the rings. */
export function hangFromStraps(eq: EquipmentSet, pose: RigPose, hold: 'handle' | 'towel') {
  const rings = eq.use('gymRings');
  /** Point `length` above the hand on the line to the strap's ceiling anchor. */
  const above = (side: Side, length: number) => {
    const hand = pose[`hand${side}`];
    return hand.clone().add(vec(hand.x, 2.34, 0).sub(hand).setLength(length));
  };
  if (hold === 'handle') {
    const kit = showPressArmKit(eq.use('pressArmKit'), ['strapHandles']);
    positionRingsAt(rings, pose.handL, pose.handR);
    rings.ringL.visible = rings.ringR.visible = false;
    for (const side of SIDES) {
      const handle = kit[`strapHandle${side}`];
      const hand = pose[`hand${side}`];
      const apex = above(side, 0.2);
      const up = apex.clone().sub(hand).normalize();
      const across = (pose[`handGripAxis${side}`] ?? vec(1)).clone();
      across.addScaledVector(up, -across.dot(up)).normalize();
      handle.position.copy(hand);
      handle.quaternion.setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(across, up, vec().crossVectors(across, up)),
      );
      positionSegmentBetween(rings[`strap${side}`], vec(hand.x, 2.34, 0), apex);
    }
    return;
  }
  const top = { L: above('L', 0.24), R: above('R', 0.24) };
  positionRingsAt(rings, top.L, top.R);
  const tails = eq.use('clothTails');
  for (const side of SIDES) {
    const tail = side === 'L' ? tails.tailL : tails.tailR;
    tail.visible = true;
    const hand = pose[`hand${side}`];
    positionSegmentBetween(tail, top[side], hand);
  }
}
