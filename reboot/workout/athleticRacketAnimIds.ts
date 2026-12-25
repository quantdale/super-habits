import type { AthleticPowerSingleLegCoreId } from '@/reboot/workout/catalog/athleticRacket/athleticPowerSingleLegCore';
import type { FunctionalMobilityFasciaId } from '@/reboot/workout/catalog/athleticRacket/functionalMobilityFascia';
import type { RacketCourtPerformanceId } from '@/reboot/workout/catalog/athleticRacket/racketCourtPerformance';
import type { TendonJointPrehabLongevityId } from '@/reboot/workout/catalog/athleticRacket/tendonJointPrehabLongevity';

/**
 * Strictly typed animation IDs for flagship Pro-Tour Tennis, Pickleball, Athletic Development,
 * Tendon/Joint Longevity, and Kinetic-Chain Mobility exercises (402 bespoke 3D exercises).
 */
export type AthleticRacketAnimId =
  | RacketCourtPerformanceId
  | AthleticPowerSingleLegCoreId
  | TendonJointPrehabLongevityId
  | FunctionalMobilityFasciaId;
