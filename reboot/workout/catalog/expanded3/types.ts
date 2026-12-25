import type {
  BodyPartCategory,
  EquipmentCategory,
  ExerciseDemoEntry,
  ExerciseDifficulty,
  MovementPattern,
  MuscleZoneId,
  SpatialMotionKind,
  TrainingStyle,
} from '@/reboot/workout/exerciseTypes';
import type { MotionBuilderSpec3 } from '@/reboot/workout/studio3d/animations/builders3';

/**
 * Self-contained specification for a Wave 3 expanded exercise (+4,096 exercises -> 8,192 total).
 */
export type ExpandedExerciseSpec3<Id extends string = string> = {
  id: Id;
  name: string;
  aliases: readonly string[];
  bodyPart: BodyPartCategory;
  equipment: EquipmentCategory;
  trainingStyle: TrainingStyle;
  movementPattern: MovementPattern;
  primaryMuscles: readonly MuscleZoneId[];
  secondaryMuscles: readonly MuscleZoneId[];
  difficulty: ExerciseDifficulty;
  tempo: string;
  isHold?: boolean;
  unilateral?: boolean;
  tags: readonly string[];
  spatialMotion?: SpatialMotionKind;
  description: string;
  formCues: readonly [string, string, string];
  breathingCue: string;
  commonMistake: string;
  phaseLabels: readonly [string, string, string, string];
  focusY?: number;
  cameraRadius?: number;
  threeQuarterTheta?: number;
  sideTheta?: number;
  frontTheta?: number;
  rearTheta?: number;
  motion: MotionBuilderSpec3;
};

export function toCatalogEntries3<Id extends string>(
  specs: readonly ExpandedExerciseSpec3<Id>[],
): ExerciseDemoEntry[] {
  return specs.map((spec) => ({
    id: spec.id,
    name: spec.name,
    aliases: spec.aliases,
    bodyPart: spec.bodyPart,
    equipment: spec.equipment,
    trainingStyle: spec.trainingStyle,
    movementPattern: spec.movementPattern,
    primaryMuscles: spec.primaryMuscles,
    secondaryMuscles: spec.secondaryMuscles,
    difficulty: spec.difficulty,
    tempo: spec.tempo,
    ...(spec.isHold !== undefined ? { isHold: spec.isHold } : {}),
    ...(spec.unilateral !== undefined ? { unilateral: spec.unilateral } : {}),
    tags: spec.tags,
    ...(spec.spatialMotion !== undefined ? { spatialMotion: spec.spatialMotion } : {}),
    animId: spec.id as ExerciseDemoEntry['animId'],
    description: spec.description,
    formCues: spec.formCues,
    breathingCue: spec.breathingCue,
    commonMistake: spec.commonMistake,
    phaseLabels: spec.phaseLabels,
    ...(spec.focusY !== undefined ? { focusY: spec.focusY } : {}),
    ...(spec.cameraRadius !== undefined ? { cameraRadius: spec.cameraRadius } : {}),
    ...(spec.threeQuarterTheta !== undefined ? { threeQuarterTheta: spec.threeQuarterTheta } : {}),
    ...(spec.sideTheta !== undefined ? { sideTheta: spec.sideTheta } : {}),
    ...(spec.frontTheta !== undefined ? { frontTheta: spec.frontTheta } : {}),
    ...(spec.rearTheta !== undefined ? { rearTheta: spec.rearTheta } : {}),
  }));
}
