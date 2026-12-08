import type { WorkoutModality } from '@/core/db/types';

export type StarterTemplateExercise = {
  catalogExerciseId: string;
  exerciseName: string;
  modality: WorkoutModality;
  targetSets: number;
  repsMin: number | null;
  repsMax: number | null;
  targetDurationSeconds?: number | null;
  restSeconds: number;
};

export type StarterRoutineBlueprint = {
  name: string;
  description: string;
  goalTag: string;
  exercises: StarterTemplateExercise[];
};

export type StarterTemplatePack = {
  id: 'ppl' | 'upper_lower' | 'full_body';
  title: string;
  subtitle: string;
  routines: StarterRoutineBlueprint[];
};

/**
 * Three original, editable starter workout templates (M2 Task 4.1) using
 * canonical built-in exercise IDs from `exerciseCatalog.ts`.
 */
export const STARTER_WORKOUT_TEMPLATES: readonly StarterTemplatePack[] = [
  {
    id: 'full_body',
    title: 'Full Body',
    subtitle: '1 balanced routine · 3x/week foundation',
    routines: [
      {
        name: 'Full Body Foundation',
        description: 'Balanced strength and core session covering all major movement patterns.',
        goalTag: 'Strength',
        exercises: [
          {
            catalogExerciseId: 'builtin_back_squat',
            exerciseName: 'Back Squat',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 6,
            repsMax: 10,
            restSeconds: 120,
          },
          {
            catalogExerciseId: 'builtin_barbell_bench_press',
            exerciseName: 'Barbell Bench Press',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 90,
          },
          {
            catalogExerciseId: 'builtin_barbell_row',
            exerciseName: 'Barbell Row',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 90,
          },
          {
            catalogExerciseId: 'builtin_overhead_press',
            exerciseName: 'Overhead Press',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 90,
          },
          {
            catalogExerciseId: 'builtin_romanian_deadlift',
            exerciseName: 'Romanian Deadlift',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 90,
          },
          {
            catalogExerciseId: 'builtin_plank',
            exerciseName: 'Plank',
            modality: 'timed',
            targetSets: 3,
            repsMin: null,
            repsMax: null,
            targetDurationSeconds: 45,
            restSeconds: 60,
          },
        ],
      },
    ],
  },
  {
    id: 'upper_lower',
    title: 'Upper / Lower',
    subtitle: '2 routines · 4x/week split',
    routines: [
      {
        name: 'Upper Body',
        description: 'Horizontal and vertical push/pull paired with shoulder and arm work.',
        goalTag: 'Hypertrophy',
        exercises: [
          {
            catalogExerciseId: 'builtin_barbell_bench_press',
            exerciseName: 'Barbell Bench Press',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 6,
            repsMax: 10,
            restSeconds: 120,
          },
          {
            catalogExerciseId: 'builtin_barbell_row',
            exerciseName: 'Barbell Row',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 90,
          },
          {
            catalogExerciseId: 'builtin_dumbbell_shoulder_press',
            exerciseName: 'Dumbbell Shoulder Press',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 90,
          },
          {
            catalogExerciseId: 'builtin_lat_pulldown',
            exerciseName: 'Lat Pulldown',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 75,
          },
          {
            catalogExerciseId: 'builtin_dumbbell_curl',
            exerciseName: 'Dumbbell Curl',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 10,
            repsMax: 15,
            restSeconds: 60,
          },
          {
            catalogExerciseId: 'builtin_triceps_pushdown',
            exerciseName: 'Triceps Pushdown',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 10,
            repsMax: 15,
            restSeconds: 60,
          },
        ],
      },
      {
        name: 'Lower Body',
        description: 'Squat, hinge, unilateral legs, calves, and core stability.',
        goalTag: 'Hypertrophy',
        exercises: [
          {
            catalogExerciseId: 'builtin_back_squat',
            exerciseName: 'Back Squat',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 6,
            repsMax: 10,
            restSeconds: 120,
          },
          {
            catalogExerciseId: 'builtin_romanian_deadlift',
            exerciseName: 'Romanian Deadlift',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 90,
          },
          {
            catalogExerciseId: 'builtin_bulgarian_split_squat',
            exerciseName: 'Bulgarian Split Squat',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 75,
          },
          {
            catalogExerciseId: 'builtin_lying_leg_curl',
            exerciseName: 'Lying Leg Curl',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 10,
            repsMax: 15,
            restSeconds: 60,
          },
          {
            catalogExerciseId: 'builtin_calf_raise',
            exerciseName: 'Calf Raise',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 12,
            repsMax: 20,
            restSeconds: 60,
          },
        ],
      },
    ],
  },
  {
    id: 'ppl',
    title: 'Push / Pull / Legs',
    subtitle: '3 routines · classic 3–6x/week split',
    routines: [
      {
        name: 'Push Day',
        description: 'Chest, shoulders, and triceps.',
        goalTag: 'Hypertrophy',
        exercises: [
          {
            catalogExerciseId: 'builtin_barbell_bench_press',
            exerciseName: 'Barbell Bench Press',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 6,
            repsMax: 10,
            restSeconds: 120,
          },
          {
            catalogExerciseId: 'builtin_dumbbell_shoulder_press',
            exerciseName: 'Dumbbell Shoulder Press',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 90,
          },
          {
            catalogExerciseId: 'builtin_lateral_raise',
            exerciseName: 'Lateral Raise',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 12,
            repsMax: 15,
            restSeconds: 60,
          },
          {
            catalogExerciseId: 'builtin_triceps_pushdown',
            exerciseName: 'Triceps Pushdown',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 10,
            repsMax: 15,
            restSeconds: 60,
          },
        ],
      },
      {
        name: 'Pull Day',
        description: 'Back, rear delts, and biceps.',
        goalTag: 'Hypertrophy',
        exercises: [
          {
            catalogExerciseId: 'builtin_lat_pulldown',
            exerciseName: 'Lat Pulldown',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 90,
          },
          {
            catalogExerciseId: 'builtin_single_arm_dumbbell_row',
            exerciseName: 'Single-Arm Dumbbell Row',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 75,
          },
          {
            catalogExerciseId: 'builtin_face_pull',
            exerciseName: 'Face Pull',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 12,
            repsMax: 15,
            restSeconds: 60,
          },
          {
            catalogExerciseId: 'builtin_hammer_curl',
            exerciseName: 'Hammer Curl',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 10,
            repsMax: 15,
            restSeconds: 60,
          },
        ],
      },
      {
        name: 'Legs Day',
        description: 'Quads, hamstrings, glutes, and calves.',
        goalTag: 'Strength',
        exercises: [
          {
            catalogExerciseId: 'builtin_back_squat',
            exerciseName: 'Back Squat',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 6,
            repsMax: 10,
            restSeconds: 120,
          },
          {
            catalogExerciseId: 'builtin_romanian_deadlift',
            exerciseName: 'Romanian Deadlift',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 90,
          },
          {
            catalogExerciseId: 'builtin_leg_press',
            exerciseName: 'Leg Press',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 10,
            repsMax: 15,
            restSeconds: 90,
          },
          {
            catalogExerciseId: 'builtin_calf_raise',
            exerciseName: 'Calf Raise',
            modality: 'weighted_strength',
            targetSets: 3,
            repsMin: 12,
            repsMax: 20,
            restSeconds: 60,
          },
        ],
      },
    ],
  },
];
