import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

type Offset = readonly [x: number, y: number, z: number];
type Hand = 'handL' | 'handR';

/**
 * Small constant corrections, in metres, applied on top of an authored exercise so the body and
 * its equipment do not pass through each other. Found by `npm run exercises:fix`.
 * Moving a hand also moves the free weight it holds. Elbow and knee values turn the bend.
 */
export type ExerciseFit = Partial<
  Record<
    | 'pelvis'
    | 'chest'
    | 'head'
    | 'handL'
    | 'handR'
    | 'footL'
    | 'footR'
    | 'elbowL'
    | 'elbowR'
    | 'kneeL'
    | 'kneeR',
    Offset
  >
>;

/** Free weights that travel with the hands, each with the hands currently holding it. */
export function heldWeights(eq: EquipmentSet, pose: RigPose) {
  const {
    ezBar,
    trapBar,
    kettlebellR,
    medicineBall,
    weightPlate,
    weightPlateR,
    mobilityDowel,
    sandbag,
    steelMace,
    steelMaceR,
    heavyClub,
    indianClubL,
    indianClubR,
    axleBar,
  } = eq.built;
  const bars = [eq.barbell, ezBar?.root, trapBar?.root, mobilityDowel?.root, axleBar?.root];
  const compact = [
    eq.dumbbellL,
    eq.dumbbellR,
    eq.kettlebell,
    kettlebellR?.root,
    medicineBall?.root,
    weightPlate?.root,
    weightPlateR?.root,
    sandbag?.root,
  ];
  const held: { object: THREE.Object3D; hands: Hand[] }[] = [];
  const add = (object: THREE.Object3D | undefined, reach: number) => {
    if (!object?.visible) return;
    const hands = (['handL', 'handR'] as const).filter(
      (hand) => pose[hand].distanceTo(object.position) < reach,
    );
    if (hands.length > 0) held.push({ object, hands });
  };
  bars.forEach((bar) => add(bar, 0.6));
  // Clubs and maces start at the end of the handle.
  [steelMace, steelMaceR, heavyClub].forEach((lever) => add(lever?.root, 0.9));
  [indianClubL, indianClubR].forEach((club) => add(club?.root, 0.12));
  compact.forEach((weight) => add(weight, 0.24));
  return held;
}

/** Hands that hold a free weight, which are the only hands a fit may move. */
export function handsHoldingWeights(eq: EquipmentSet, pose: RigPose): Set<Hand> {
  return new Set(heldWeights(eq, pose).flatMap(({ hands }) => hands));
}

export function applyExerciseFit(pose: RigPose, eq: EquipmentSet, fit: ExerciseFit) {
  const plus = (point: THREE.Vector3, offset: Offset | undefined, scale = 1) =>
    offset ? point.clone().addScaledVector(new THREE.Vector3(...offset), scale) : point;

  if (fit.handL || fit.handR) {
    for (const { object, hands } of heldWeights(eq, pose)) {
      for (const hand of hands) {
        object.position.copy(plus(object.position, fit[hand], 1 / hands.length));
      }
    }
  }
  pose.pelvis = plus(pose.pelvis, fit.pelvis);
  pose.ribcage = plus(pose.ribcage, fit.chest);
  if (pose.spineMid) {
    pose.spineMid = plus(plus(pose.spineMid, fit.pelvis, 0.5), fit.chest, 0.5);
  }
  pose.head = plus(plus(pose.head, fit.chest), fit.head);
  pose.handL = plus(pose.handL, fit.handL);
  pose.handR = plus(pose.handR, fit.handR);
  pose.footL = plus(pose.footL, fit.footL);
  pose.footR = plus(pose.footR, fit.footR);
  pose.elbowPoleL = plus(pose.elbowPoleL, fit.elbowL);
  pose.elbowPoleR = plus(pose.elbowPoleR, fit.elbowR);
  pose.kneePoleL = plus(pose.kneePoleL, fit.kneeL);
  pose.kneePoleR = plus(pose.kneePoleR, fit.kneeR);
}
