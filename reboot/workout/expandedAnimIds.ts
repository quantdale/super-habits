import type { ArmsExpandedId } from '@/reboot/workout/catalog/expanded/armsExpanded';
import type { BackExpandedId } from '@/reboot/workout/catalog/expanded/backExpanded';
import type { CardioSportsExpandedId } from '@/reboot/workout/catalog/expanded/cardioSportsExpanded';
import type { ChestExpandedId } from '@/reboot/workout/catalog/expanded/chestExpanded';
import type { CoreExpandedId } from '@/reboot/workout/catalog/expanded/coreExpanded';
import type { LegsExpandedId } from '@/reboot/workout/catalog/expanded/legsExpanded';
import type { MobilityRecoveryExpandedId } from '@/reboot/workout/catalog/expanded/mobilityRecoveryExpanded';
import type { ShouldersExpandedId } from '@/reboot/workout/catalog/expanded/shouldersExpanded';

/**
 * Strictly typed animation IDs for all 1,655 expanded workout exercises across the 8 domain packs,
 * expanding the total live 3D workout library from 393 to 2,048 exercises.
 */
export type ExpandedAnimId =
  | ChestExpandedId
  | BackExpandedId
  | ShouldersExpandedId
  | ArmsExpandedId
  | LegsExpandedId
  | CoreExpandedId
  | CardioSportsExpandedId
  | MobilityRecoveryExpandedId;
