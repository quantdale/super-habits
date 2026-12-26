import type { AthleticRacketAnimId } from '@/reboot/workout/athleticRacketAnimIds';
import { ATHLETIC_POWER_SINGLE_LEG_CORE_SPECS } from '@/reboot/workout/catalog/athleticRacket/athleticPowerSingleLegCore';
import { FUNCTIONAL_MOBILITY_FASCIA_SPECS } from '@/reboot/workout/catalog/athleticRacket/functionalMobilityFascia';
import { RACKET_COURT_PERFORMANCE_SPECS } from '@/reboot/workout/catalog/athleticRacket/racketCourtPerformance';
import { TENDON_JOINT_PREHAB_LONGEVITY_SPECS } from '@/reboot/workout/catalog/athleticRacket/tendonJointPrehabLongevity';
import {
  toAthleticRacketCatalogEntries,
  type AthleticRacketExerciseSpec,
} from '@/reboot/workout/catalog/athleticRacket/types';
import type { ExerciseDemoEntry } from '@/reboot/workout/exerciseTypes';

function widenAthleticPack<Id extends AthleticRacketAnimId>(
  pack: readonly AthleticRacketExerciseSpec<Id>[],
): readonly AthleticRacketExerciseSpec<AthleticRacketAnimId>[] {
  return pack;
}

/**
 * Flagship Pro-Tour Tennis, Pickleball, Hard-Court Deceleration, Rotational Power,
 * Tendon/Joint Longevity, and Kinetic-Chain Mobility specifications (402 bespoke 3D drills).
 */
export const ALL_ATHLETIC_RACKET_SPECS: readonly AthleticRacketExerciseSpec<AthleticRacketAnimId>[] =
  [
    ...widenAthleticPack(RACKET_COURT_PERFORMANCE_SPECS),
    ...widenAthleticPack(ATHLETIC_POWER_SINGLE_LEG_CORE_SPECS),
    ...widenAthleticPack(TENDON_JOINT_PREHAB_LONGEVITY_SPECS),
    ...widenAthleticPack(FUNCTIONAL_MOBILITY_FASCIA_SPECS),
  ];

export const ATHLETIC_RACKET_EXERCISES: readonly ExerciseDemoEntry[] =
  toAthleticRacketCatalogEntries(ALL_ATHLETIC_RACKET_SPECS);
