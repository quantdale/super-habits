import type * as THREE from 'three';
import type { MuscleZoneId } from '@/reboot/workout/exerciseTypes';
import type { Side, SolvedRig } from '@/reboot/workout/studio3d/rigTypes';

export const TRUNK_PARTS = ['chest', 'belly', 'pelvis', 'traps', 'neck', 'head'] as const;
export const LIMB_PARTS = [
  'shoulder',
  'upperArm',
  'elbow',
  'forearm',
  'hand',
  'hip',
  'thigh',
  'knee',
  'shin',
  'shoe',
] as const;

type TrunkPart = (typeof TRUNK_PARTS)[number];
type LimbPart = (typeof LIMB_PARTS)[number];
export type BodyPart = TrunkPart | `${LimbPart}${Side}`;

/** A convex mesh standing for one body part when checking that nothing passes through it. */
export type BodySolid = { part: BodyPart; mesh: THREE.Mesh };

/**
 * What the workout studio needs from a mannequin. A model only draws the skeleton it is handed;
 * it never sees which exercise is playing, so one model serves every exercise.
 */
export type Mannequin = {
  root: THREE.Group;
  /** Moves the body to a solved skeleton. Called every frame. */
  applyRig: (rig: SolvedRig) => void;
  /** Colours working muscles. `pulse01` rises and falls with effort. */
  setActiveMuscles: (
    primary: readonly MuscleZoneId[],
    secondary: readonly MuscleZoneId[],
    pulse01: number,
    showHighlight?: boolean,
  ) => void;
  /**
   * The body's volume: at least one mesh for every `BodyPart`, inside `root` and moved by
   * `applyRig`. Visible parts can serve directly when they are convex. Otherwise add simple
   * hidden shapes (`visible = false`) as thick as the visible body.
   */
  solids: readonly BodySolid[];
};
