import type * as THREE from 'three';
import type { MovementAnimId, MuscleZoneId } from '@/reboot/workout/exerciseTypes';
import type { HandGripId } from '@/reboot/workout/studio3d/FormaSkinnedRig';
import type {
  EquipmentStationId,
  EquipmentTrackFrameState,
} from '@/reboot/workout/studio3d/equipmentInteraction';

/**
 * Exact channel layout matching `_muscle_0.._muscle_3` RGBA vertex attributes
 * baked into `public/studio3d/forma_skinned_v2.glb`.
 */
export const SKINNED_MUSCLE_ORDER: readonly (MuscleZoneId | '_pad')[] = [
  'chest',
  'back',
  'traps',
  'lower_back',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'core',
  'obliques',
  'glutes',
  'quads',
  'hamstrings',
  'adductors',
  'calves',
  '_pad',
] as const;

/**
 * Canonical 31 non-finger, non-socket, non-root active deform bones in
 * `public/studio3d/forma_skinned_v2.glb` / `tools/motion-pipeline/mannequin_v2_rest.json`.
 * Index order MUST match `tools/motion-pipeline/compiler/shanim_encoder.py` byte-for-byte.
 */
export const SHANIM_ACTIVE_BONES = [
  'pelvis',
  'spine_01',
  'spine_02',
  'spine_03',
  'spine_04',
  'neck_01',
  'head',
  'clavicle_l',
  'scapula_l',
  'upperarm_l',
  'upperarm_twist_l',
  'lowerarm_l',
  'lowerarm_twist_l',
  'hand_l',
  'clavicle_r',
  'scapula_r',
  'upperarm_r',
  'upperarm_twist_r',
  'lowerarm_r',
  'lowerarm_twist_r',
  'hand_r',
  'thigh_l',
  'thigh_twist_l',
  'calf_l',
  'foot_l',
  'ball_l',
  'thigh_r',
  'thigh_twist_r',
  'calf_r',
  'foot_r',
  'ball_r',
] as const;

export type ShanimActiveBoneName = (typeof SHANIM_ACTIVE_BONES)[number];

export type ShanimCycleUnit =
  | 'stride_pair'
  | 'crank_rev'
  | 'bilateral_rep'
  | 'unilateral_rep'
  | 'isometric_breath'
  | 'multi_stage_complex';

export type ShanimMigrationStatus = 'MIGRATED_V2' | 'HYBRID_V2' | 'RETAINED_V1';

export type ShanimSurfaceType = 'treadmill' | 'mat' | 'bench' | 'floor' | 'machine';

export type ShanimEquipmentTrackKind = 'none' | 'transform6' | 'scalarDof1' | 'point3';

export type ShanimEquipmentTargetField =
  'transform6' | 'scalarDof' | 'cyclePhase' | 'handTargetL' | 'handTargetR' | 'worldPoint0';

export type ShanimEquipmentBinding = {
  readonly stationId: EquipmentStationId;
  readonly trackKind: ShanimEquipmentTrackKind;
  readonly targetField?: ShanimEquipmentTargetField;
  readonly targetPart?: string;
  readonly dofId?: string;
  readonly scale?: number;
  readonly mode?: string;
  readonly rootTransform?: EquipmentTrackFrameState['rootTransform'];
  readonly cableAttachment?: EquipmentTrackFrameState['cableAttachment'];
  readonly cablePulleyId?: EquipmentTrackFrameState['cablePulleyId'];
  readonly showLapPad?: boolean;
  readonly showSafetyPins?: boolean;
  readonly showPlates?: boolean;
  readonly showLatThighPad?: boolean;
  readonly showCableFootPlate?: boolean;
  readonly showTBarHandle?: boolean;
  readonly handTargetsFromGripSockets?: boolean | 'L' | 'R' | 'both';
};

export type ShanimManifestExerciseEntry = {
  readonly status: ShanimMigrationStatus;
  readonly packId: string;
  readonly byteOffset: number;
  readonly byteLength: number;
  readonly durationSec: number;
  readonly cycleUnit?: ShanimCycleUnit;
  readonly surfaceSpec?: {
    readonly type: ShanimSurfaceType;
    readonly y: number;
  };
  readonly beltTravelPerCycle?: number;
  readonly sourceLane?: string;
  readonly videoFile?: string | null;
  readonly fallbackReason?: string | null;
  readonly equipmentBindings?: readonly ShanimEquipmentBinding[];
};

export type ShanimManifest = {
  readonly version: number;
  readonly activeBones?: readonly string[];
  readonly packs: Readonly<Record<string, string>>;
  readonly exercises: Readonly<Record<string, ShanimManifestExerciseEntry>>;
};

export type ShanimDecodedEquipTrack =
  | {
      readonly kind: 'transform6';
      readonly binding: ShanimEquipmentBinding;
      /** Flat xyz positions (meters) of length `frameCount * 3` */
      readonly positions: Float32Array;
      /** Flat xyzw quaternions of length `frameCount * 4` */
      readonly quaternions: Float32Array;
    }
  | {
      readonly kind: 'scalarDof1';
      readonly binding: ShanimEquipmentBinding;
      /** Scalar values of length `frameCount` */
      readonly values: Float32Array;
    }
  | {
      readonly kind: 'point3';
      readonly binding: ShanimEquipmentBinding;
      /** Flat xyz points (meters) of length `frameCount * 3` */
      readonly points: Float32Array;
    };

/**
 * FK-evaluable skeletal clip contract shared by raw JS clips and decoded `.shanim` clips.
 */
export type SkinnedSkeletalClip = {
  readonly animId: MovementAnimId;
  readonly durationSec: number;
  readonly frameCount: number;
  readonly source: string;
  readonly license: string;
  readonly surfaceType: ShanimSurfaceType;
  readonly surfaceY: number;
  readonly beltTravelPerCycle: number;
  readonly times: readonly number[];
  readonly positions: Readonly<Record<string, readonly number[] | Float32Array>>;
  readonly rotations: Readonly<Record<string, readonly number[] | Float32Array>>;
};

/**
 * Full decoded `.shanim` v1-Compact clip ready for both `THREE.AnimationMixer`
 * playback and deterministic Node/Vitest FK + collision evaluation.
 */
export type DecodedShanimClip = SkinnedSkeletalClip & {
  readonly version: number;
  readonly flags: number;
  readonly boneNames: readonly ShanimActiveBoneName[];
  readonly phaseBounds: readonly [number, number, number, number];
  readonly phaseScrub: readonly [number, number, number, number];
  readonly contraction01: Uint8Array;
  readonly gripIdL: Uint8Array;
  readonly gripIdR: Uint8Array;
  readonly equipmentBindings: readonly ShanimEquipmentBinding[];
  readonly equipTracks: readonly ShanimDecodedEquipTrack[];
  readonly cycleUnit: ShanimCycleUnit;
  readonly threeClip: THREE.AnimationClip;
};

export type EvaluatedShanimFrame = {
  readonly cycle01: number;
  readonly phaseIndex: 0 | 1 | 2 | 3;
  readonly contraction01: number;
  readonly gripL: HandGripId | null;
  readonly gripR: HandGripId | null;
  readonly equipmentStates: EquipmentTrackFrameState[];
};
