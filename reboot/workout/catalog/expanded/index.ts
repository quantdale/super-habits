import type { ExerciseDemoEntry } from '@/reboot/workout/exerciseTypes';
import type { ExpandedAnimId } from '@/reboot/workout/expandedAnimIds';
import { ARMS_EXPANDED_SPECS } from '@/reboot/workout/catalog/expanded/armsExpanded';
import { BACK_EXPANDED_SPECS } from '@/reboot/workout/catalog/expanded/backExpanded';
import { CARDIO_SPORTS_EXPANDED_SPECS } from '@/reboot/workout/catalog/expanded/cardioSportsExpanded';
import { CHEST_EXPANDED_SPECS } from '@/reboot/workout/catalog/expanded/chestExpanded';
import { CORE_EXPANDED_SPECS } from '@/reboot/workout/catalog/expanded/coreExpanded';
import { LEGS_EXPANDED_SPECS } from '@/reboot/workout/catalog/expanded/legsExpanded';
import { MOBILITY_RECOVERY_EXPANDED_SPECS } from '@/reboot/workout/catalog/expanded/mobilityRecoveryExpanded';
import { SHOULDERS_EXPANDED_SPECS } from '@/reboot/workout/catalog/expanded/shouldersExpanded';
import {
  toCatalogEntries,
  type ExpandedExerciseSpec,
} from '@/reboot/workout/catalog/expanded/types';

function widenPack<Id extends ExpandedAnimId>(
  pack: readonly ExpandedExerciseSpec<Id>[],
): readonly ExpandedExerciseSpec<ExpandedAnimId>[] {
  return pack;
}

/**
 * All 1,655 expanded exercise specifications across all 8 body-part buckets and 12 training
 * disciplines, pairing catalog metadata with calibrated 3D motion specs.
 */
export const ALL_EXPANDED_SPECS: readonly ExpandedExerciseSpec<ExpandedAnimId>[] = [
  ...widenPack(CHEST_EXPANDED_SPECS),
  ...widenPack(BACK_EXPANDED_SPECS),
  ...widenPack(SHOULDERS_EXPANDED_SPECS),
  ...widenPack(ARMS_EXPANDED_SPECS),
  ...widenPack(LEGS_EXPANDED_SPECS),
  ...widenPack(CORE_EXPANDED_SPECS),
  ...widenPack(CARDIO_SPORTS_EXPANDED_SPECS),
  ...widenPack(MOBILITY_RECOVERY_EXPANDED_SPECS),
];

/**
 * Aggregated expanded exercise library entries (1,655 new exercises expanding the catalog
 * from 393 to 2,048 total exercises).
 */
export const EXPANDED_EXERCISES: readonly ExerciseDemoEntry[] =
  toCatalogEntries(ALL_EXPANDED_SPECS);
