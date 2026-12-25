import type { ArmsExpanded2Id } from '@/reboot/workout/catalog/expanded2/armsExpanded2';
import type { BackExpanded2Id } from '@/reboot/workout/catalog/expanded2/backExpanded2';
import type { ChestExpanded2Id } from '@/reboot/workout/catalog/expanded2/chestExpanded2';
import type { CombatSportsExpanded2Id } from '@/reboot/workout/catalog/expanded2/combatSportsExpanded2';
import type { CoreExpanded2Id } from '@/reboot/workout/catalog/expanded2/coreExpanded2';
import type { LegsExpanded2Id } from '@/reboot/workout/catalog/expanded2/legsExpanded2';
import type { ShouldersExpanded2Id } from '@/reboot/workout/catalog/expanded2/shouldersExpanded2';
import type { YogaPrimalRehabExpanded2Id } from '@/reboot/workout/catalog/expanded2/yogaPrimalRehabExpanded2';

/**
 * Strictly typed animation IDs for Wave 2 expanded workout exercises (+2,048 new exercises,
 * growing the live 3D workout library from 2,048 to 4,096 exercises).
 */
export type ExpandedAnimId2 =
  | ChestExpanded2Id
  | BackExpanded2Id
  | ShouldersExpanded2Id
  | ArmsExpanded2Id
  | LegsExpanded2Id
  | CoreExpanded2Id
  | CombatSportsExpanded2Id
  | YogaPrimalRehabExpanded2Id;
