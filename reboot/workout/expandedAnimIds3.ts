import type { ArmsGripArmliftingExpanded3Id } from '@/reboot/workout/catalog/expanded3/armsGripArmliftingExpanded3';
import type { BackSuspensionRowingExpanded3Id } from '@/reboot/workout/catalog/expanded3/backSuspensionRowingPullExpanded3';
import type { CardioCourtRacquetFieldExpanded3Id } from '@/reboot/workout/catalog/expanded3/cardioCourtRacquetFieldSportsExpanded3';
import type { CardioIceWaterWinterExpanded3Id } from '@/reboot/workout/catalog/expanded3/cardioIceWaterWinterOutdoorExpanded3';
import type { CardioTrackFieldExpanded3Id } from '@/reboot/workout/catalog/expanded3/cardioTrackFieldAthleticsExpanded3';
import type { CardioTraditionalMartialExpanded3Id } from '@/reboot/workout/catalog/expanded3/cardioTraditionalMartialCombosExpanded3';
import type { ChestSuspensionBenchExpanded3Id } from '@/reboot/workout/catalog/expanded3/chestSuspensionBenchExpanded3';
import type { CoreMedBallStrongmanExpanded3Id } from '@/reboot/workout/catalog/expanded3/coreMedBallStrongmanFlagsExpanded3';
import type { CorePilatesPropsSliderExpanded3Id } from '@/reboot/workout/catalog/expanded3/corePilatesPropsSliderBallExpanded3';
import type { LegsBarreOtagoExpanded3Id } from '@/reboot/workout/catalog/expanded3/legsBarreOtagoRehabExpanded3';
import type { LegsPowerliftingBiomechExpanded3Id } from '@/reboot/workout/catalog/expanded3/legsPowerliftingBiomechExpanded3';
import type { MobilityClinicalNeuroExpanded3Id } from '@/reboot/workout/catalog/expanded3/mobilityClinicalNeuroPostureExpanded3';
import type { MobilityErgonomicTravelExpanded3Id } from '@/reboot/workout/catalog/expanded3/mobilityErgonomicTravelAthleteExpanded3';
import type { MobilityTaiChiQigongExpanded3Id } from '@/reboot/workout/catalog/expanded3/mobilityTaiChiQigongSomaticExpanded3';
import type { MobilityYinAshtangaPropExpanded3Id } from '@/reboot/workout/catalog/expanded3/mobilityYinAshtangaPropYogaExpanded3';
import type { ShouldersClubBandExpanded3Id } from '@/reboot/workout/catalog/expanded3/shouldersClubBandThrowExpanded3';

/**
 * Strictly typed animation IDs for Wave 3 expanded workout exercises (+4,096 new exercises,
 * growing the live 3D workout library from 4,096 to 8,192 exercises).
 */
export type ExpandedAnimId3 =
  | ChestSuspensionBenchExpanded3Id
  | BackSuspensionRowingExpanded3Id
  | ShouldersClubBandExpanded3Id
  | ArmsGripArmliftingExpanded3Id
  | LegsPowerliftingBiomechExpanded3Id
  | LegsBarreOtagoExpanded3Id
  | CorePilatesPropsSliderExpanded3Id
  | CoreMedBallStrongmanExpanded3Id
  | CardioTrackFieldExpanded3Id
  | CardioCourtRacquetFieldExpanded3Id
  | CardioIceWaterWinterExpanded3Id
  | CardioTraditionalMartialExpanded3Id
  | MobilityTaiChiQigongExpanded3Id
  | MobilityYinAshtangaPropExpanded3Id
  | MobilityClinicalNeuroExpanded3Id
  | MobilityErgonomicTravelExpanded3Id;
