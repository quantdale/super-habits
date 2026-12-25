import type * as THREE from 'three';

/**
 * The skeleton, in metres. Every exercise pose and every machine is built around these, and a
 * mannequin model must fit them. Changing one moves all exercises: run `npm run exercises:fix`.
 */
export const RIG_DIMS = {
  upperArm: 0.274,
  /** Elbow to the centre of the grip. */
  forearm: 0.256,
  /** The end of the forearm length that turns when a closed hand bends at the wrist. */
  wristToGrip: 0.038,
  thigh: 0.42,
  shin: 0.41,
  shoulderHalfWidth: 0.196,
  hipHalfWidth: 0.098,
  /** Shoulder joints sit this far below the `ribcage` point. */
  shoulderDrop: 0.022,
  /** Ankle joint above the sole. */
  ankleHeight: 0.058,
} as const;

/** Shoe outline around the sole point, used to keep feet out of the floor. */
export const FOOT_DIMS = { halfWidth: 0.046, heel: 0.057, toe: 0.177, height: 0.07 } as const;

export type Side = 'L' | 'R';

export type HandPosture = 'grip' | 'flat' | 'neutral' | 'fist';

/**
 * What an exercise animation describes: where the trunk, hands and feet are, plus which way
 * elbows and knees point. `solveRig` works out everything in between.
 * The figure faces +Z, so its RIGHT side is -X.
 */
export type RigPose = {
  pelvis: THREE.Vector3;
  ribcage: THREE.Vector3;
  head: THREE.Vector3;
  /** Mid-spine point for rounding or arching the back (defaults to a straight spine) */
  spineMid?: THREE.Vector3;
  /** Direction the chest faces */
  torsoForward: THREE.Vector3;
  /** Direction of the figure's right side */
  torsoRight: THREE.Vector3;
  /** Set these when the hips face a different way from the chest (twists) */
  pelvisForward?: THREE.Vector3;
  pelvisRight?: THREE.Vector3;
  handL: THREE.Vector3;
  handR: THREE.Vector3;
  /** Sole position under the ankle */
  footL: THREE.Vector3;
  footR: THREE.Vector3;
  /** Direction each elbow / knee points when bent */
  elbowPoleL: THREE.Vector3;
  elbowPoleR: THREE.Vector3;
  kneePoleL: THREE.Vector3;
  kneePoleR: THREE.Vector3;
  /** Toe direction (defaults to flat on the floor, facing the way the hips face) */
  footForwardL?: THREE.Vector3;
  footForwardR?: THREE.Vector3;
  /** Gaze direction (defaults to the chest direction) */
  headForward?: THREE.Vector3;
  /** 'flat' presses the palm on a surface; everything else is a closed hand */
  handPostureL?: HandPosture;
  handPostureR?: HandPosture;
  /** Finger direction and surface normal for flat hands */
  handForwardL?: THREE.Vector3;
  handForwardR?: THREE.Vector3;
  handPalmNormalL?: THREE.Vector3;
  handPalmNormalR?: THREE.Vector3;
  /** Forearm roll in radians, used to orient held dumbbells and kettlebells */
  handRollL?: number;
  handRollR?: number;
  /** Direction of the bar or handle inside a closed hand */
  handGripAxisL?: THREE.Vector3;
  handGripAxisR?: THREE.Vector3;
  /**
   * Knuckle direction of a closed hand, for exercises that bend the wrist. The forearm stays aimed
   * at `handL` / `handR` and the hand tilts away from it. Defaults to a straight wrist.
   */
  knucklesL?: THREE.Vector3;
  knucklesR?: THREE.Vector3;
  /** Shoulder shrug (+up) and reach (+forward) in metres */
  shoulderLiftL?: number;
  shoulderLiftR?: number;
  shoulderProtractL?: number;
  shoulderProtractR?: number;
  /** Kettlebells stay balanced upside down above the fist instead of resting on the wrist. */
  bottomsUp?: boolean;
};

export type SolvedLimbs = {
  shoulder: THREE.Vector3;
  elbow: THREE.Vector3;
  /** Centre of the grip, or the palm when the hand is flat */
  hand: THREE.Vector3;
  hip: THREE.Vector3;
  knee: THREE.Vector3;
  ankle: THREE.Vector3;
  sole: THREE.Vector3;
  /** Direction the biceps face */
  armFront: THREE.Vector3;
  /** Direction from elbow to wrist */
  forearmDir: THREE.Vector3;
  /** True when the palm presses on a surface, false when the hand is closed */
  handFlat: boolean;
  /** Finger direction when flat, knuckle direction when closed */
  handDir: THREE.Vector3;
  /** Out of the surface when flat, square to the held bar when closed */
  handFront: THREE.Vector3;
  /** Direction the quads and shin face */
  legFront: THREE.Vector3;
  toeDir: THREE.Vector3;
  /** Direction the top of the foot faces */
  instep: THREE.Vector3;
};

/** A pose with every joint worked out. This is all a mannequin model is given. */
export type SolvedRig = Record<Side, SolvedLimbs> & {
  pelvis: THREE.Vector3;
  spineMid: THREE.Vector3;
  ribcage: THREE.Vector3;
  head: THREE.Vector3;
  /** Direction of the spine below and above its middle */
  lowerUp: THREE.Vector3;
  upperUp: THREE.Vector3;
  pelvisFront: THREE.Vector3;
  torsoFront: THREE.Vector3;
  headUp: THREE.Vector3;
  gaze: THREE.Vector3;
  /** Average shrug of both shoulders, in metres */
  shoulderLift: number;
};
