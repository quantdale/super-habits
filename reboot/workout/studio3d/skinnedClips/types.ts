import type { MovementAnimId, MuscleZoneId } from '@/reboot/workout/exerciseTypes';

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

export type SkinnedSkeletalClip = {
  readonly animId: MovementAnimId;
  readonly durationSec: number;
  readonly frameCount: number;
  readonly source: string;
  readonly license: string;
  readonly surfaceType: 'treadmill' | 'mat';
  readonly surfaceY: number;
  readonly beltTravelPerCycle: number;
  readonly times: readonly number[];
  readonly positions: Readonly<Record<string, readonly number[]>>;
  readonly rotations: Readonly<Record<string, readonly number[]>>;
};
