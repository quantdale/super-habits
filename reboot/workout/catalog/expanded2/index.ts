import type { ExerciseDemoEntry } from '@/reboot/workout/exerciseTypes';
import type { ExpandedAnimId2 } from '@/reboot/workout/expandedAnimIds2';
import { ARMS_EXPANDED2_SPECS } from '@/reboot/workout/catalog/expanded2/armsExpanded2';
import { BACK_EXPANDED2_SPECS } from '@/reboot/workout/catalog/expanded2/backExpanded2';
import { CHEST_EXPANDED2_SPECS } from '@/reboot/workout/catalog/expanded2/chestExpanded2';
import { COMBAT_SPORTS_EXPANDED2_SPECS } from '@/reboot/workout/catalog/expanded2/combatSportsExpanded2';
import { CORE_EXPANDED2_SPECS } from '@/reboot/workout/catalog/expanded2/coreExpanded2';
import { LEGS_EXPANDED2_SPECS } from '@/reboot/workout/catalog/expanded2/legsExpanded2';
import { SHOULDERS_EXPANDED2_SPECS } from '@/reboot/workout/catalog/expanded2/shouldersExpanded2';
import { YOGA_PRIMAL_REHAB_EXPANDED2_SPECS } from '@/reboot/workout/catalog/expanded2/yogaPrimalRehabExpanded2';
import {
  toCatalogEntries2,
  type ExpandedExerciseSpec2,
} from '@/reboot/workout/catalog/expanded2/types';

function widenPack2<Id extends ExpandedAnimId2>(
  pack: readonly ExpandedExerciseSpec2<Id>[],
): readonly ExpandedExerciseSpec2<ExpandedAnimId2>[] {
  return pack;
}

/**
 * All 2,048 Wave 2 expanded exercise specifications across all 8 body-part buckets and
 * expanded movement disciplines (Yoga Asanas, Classical Pilates, Martial Arts & Combat,
 * Gymnastics Skills, Kettlebell/Mace/Club, Strongman/Olympic, Clinical PT & Rehab,
 * Animal Flow, FRC PAILs/RAILs, and Accessible Chair/Desk Conditioning).
 */
export const ALL_EXPANDED_SPECS_2: readonly ExpandedExerciseSpec2<ExpandedAnimId2>[] = [
  ...widenPack2(CHEST_EXPANDED2_SPECS),
  ...widenPack2(BACK_EXPANDED2_SPECS),
  ...widenPack2(SHOULDERS_EXPANDED2_SPECS),
  ...widenPack2(ARMS_EXPANDED2_SPECS),
  ...widenPack2(LEGS_EXPANDED2_SPECS),
  ...widenPack2(CORE_EXPANDED2_SPECS),
  ...widenPack2(COMBAT_SPORTS_EXPANDED2_SPECS),
  ...widenPack2(YOGA_PRIMAL_REHAB_EXPANDED2_SPECS),
];

/**
 * Aggregated Wave 2 expanded exercise library entries (+2,048 new exercises expanding the
 * live catalog from 2,048 to 4,096 total exercises).
 */
export const EXPANDED_EXERCISES_2: readonly ExerciseDemoEntry[] =
  toCatalogEntries2(ALL_EXPANDED_SPECS_2);
