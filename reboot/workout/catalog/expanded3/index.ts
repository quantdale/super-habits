import type { ExerciseDemoEntry } from '@/reboot/workout/exerciseTypes';
import type { ExpandedAnimId3 } from '@/reboot/workout/expandedAnimIds3';
import { ARMS_GRIP_ARMLIFTING_EXPANDED3_SPECS } from '@/reboot/workout/catalog/expanded3/armsGripArmliftingExpanded3';
import { BACK_SUSPENSION_ROWING_EXPANDED3_SPECS } from '@/reboot/workout/catalog/expanded3/backSuspensionRowingPullExpanded3';
import { CARDIO_COURT_RACQUET_FIELD_EXPANDED3_SPECS } from '@/reboot/workout/catalog/expanded3/cardioCourtRacquetFieldSportsExpanded3';
import { CARDIO_ICE_WATER_WINTER_EXPANDED3_SPECS } from '@/reboot/workout/catalog/expanded3/cardioIceWaterWinterOutdoorExpanded3';
import { CARDIO_TRACK_FIELD_EXPANDED3_SPECS } from '@/reboot/workout/catalog/expanded3/cardioTrackFieldAthleticsExpanded3';
import { CARDIO_TRADITIONAL_MARTIAL_EXPANDED3_SPECS } from '@/reboot/workout/catalog/expanded3/cardioTraditionalMartialCombosExpanded3';
import { CHEST_SUSPENSION_BENCH_EXPANDED3_SPECS } from '@/reboot/workout/catalog/expanded3/chestSuspensionBenchExpanded3';
import { CORE_MEDBALL_STRONGMAN_EXPANDED3_SPECS } from '@/reboot/workout/catalog/expanded3/coreMedBallStrongmanFlagsExpanded3';
import { CORE_PILATES_PROPS_SLIDER_EXPANDED3_SPECS } from '@/reboot/workout/catalog/expanded3/corePilatesPropsSliderBallExpanded3';
import { LEGS_BARRE_OTAGO_EXPANDED3_SPECS } from '@/reboot/workout/catalog/expanded3/legsBarreOtagoRehabExpanded3';
import { LEGS_POWERLIFTING_BIOMECH_EXPANDED3_SPECS } from '@/reboot/workout/catalog/expanded3/legsPowerliftingBiomechExpanded3';
import { MOBILITY_CLINICAL_NEURO_EXPANDED3_SPECS } from '@/reboot/workout/catalog/expanded3/mobilityClinicalNeuroPostureExpanded3';
import { MOBILITY_ERGONOMIC_TRAVEL_EXPANDED3_SPECS } from '@/reboot/workout/catalog/expanded3/mobilityErgonomicTravelAthleteExpanded3';
import { MOBILITY_TAICHI_QIGONG_EXPANDED3_SPECS } from '@/reboot/workout/catalog/expanded3/mobilityTaiChiQigongSomaticExpanded3';
import { MOBILITY_YIN_ASHTANGA_PROP_EXPANDED3_SPECS } from '@/reboot/workout/catalog/expanded3/mobilityYinAshtangaPropYogaExpanded3';
import { SHOULDERS_CLUB_BAND_EXPANDED3_SPECS } from '@/reboot/workout/catalog/expanded3/shouldersClubBandThrowExpanded3';
import {
  toCatalogEntries3,
  type ExpandedExerciseSpec3,
} from '@/reboot/workout/catalog/expanded3/types';

function widenPack3<Id extends ExpandedAnimId3>(
  pack: readonly ExpandedExerciseSpec3<Id>[],
): readonly ExpandedExerciseSpec3<ExpandedAnimId3>[] {
  return pack;
}

/**
 * All 4,096 Wave 3 expanded exercise specifications across 16 disjoint movement-discipline packs,
 * expanding the live 3D workout library from 4,096 to 8,192 exercises.
 */
export const ALL_EXPANDED_SPECS_3: readonly ExpandedExerciseSpec3<ExpandedAnimId3>[] = [
  ...widenPack3(CHEST_SUSPENSION_BENCH_EXPANDED3_SPECS),
  ...widenPack3(BACK_SUSPENSION_ROWING_EXPANDED3_SPECS),
  ...widenPack3(SHOULDERS_CLUB_BAND_EXPANDED3_SPECS),
  ...widenPack3(ARMS_GRIP_ARMLIFTING_EXPANDED3_SPECS),
  ...widenPack3(LEGS_POWERLIFTING_BIOMECH_EXPANDED3_SPECS),
  ...widenPack3(LEGS_BARRE_OTAGO_EXPANDED3_SPECS),
  ...widenPack3(CORE_PILATES_PROPS_SLIDER_EXPANDED3_SPECS),
  ...widenPack3(CORE_MEDBALL_STRONGMAN_EXPANDED3_SPECS),
  ...widenPack3(CARDIO_TRACK_FIELD_EXPANDED3_SPECS),
  ...widenPack3(CARDIO_COURT_RACQUET_FIELD_EXPANDED3_SPECS),
  ...widenPack3(CARDIO_ICE_WATER_WINTER_EXPANDED3_SPECS),
  ...widenPack3(CARDIO_TRADITIONAL_MARTIAL_EXPANDED3_SPECS),
  ...widenPack3(MOBILITY_TAICHI_QIGONG_EXPANDED3_SPECS),
  ...widenPack3(MOBILITY_YIN_ASHTANGA_PROP_EXPANDED3_SPECS),
  ...widenPack3(MOBILITY_CLINICAL_NEURO_EXPANDED3_SPECS),
  ...widenPack3(MOBILITY_ERGONOMIC_TRAVEL_EXPANDED3_SPECS),
];

/**
 * Aggregated Wave 3 expanded exercise library entries (+4,096 new exercises expanding the
 * live catalog from 4,096 to 8,192 total exercises).
 */
export const EXPANDED_EXERCISES_3: readonly ExerciseDemoEntry[] =
  toCatalogEntries3(ALL_EXPANDED_SPECS_3);
