import type * as THREE from 'three';

/** Bone lengths and widths in metres. Every exercise pose is authored against these. */
export const RIG_DIMS = {
  upperArm: 0.274,
  forearm: 0.256,
  thigh: 0.42,
  shin: 0.41,
  shoulderHalfWidth: 0.196,
  hipHalfWidth: 0.098,
} as const;

export type Side = 'L' | 'R';

export type HandPosture = 'grip' | 'flat' | 'neutral' | 'fist';

/**
 * What an exercise animation describes: where the trunk, hands and feet are, plus which way
 * elbows and knees point. The mannequin solves everything in between.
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
  /** Shoulder shrug (+up) and reach (+forward) in metres */
  shoulderLiftL?: number;
  shoulderLiftR?: number;
  shoulderProtractL?: number;
  shoulderProtractR?: number;
};

export type SolvedLimbs = {
  shoulder: THREE.Vector3;
  elbow: THREE.Vector3;
  hand: THREE.Vector3;
  hip: THREE.Vector3;
  knee: THREE.Vector3;
  ankle: THREE.Vector3;
  sole: THREE.Vector3;
};

export type SolvedRig = Record<Side, SolvedLimbs>;
