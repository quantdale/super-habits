import type { TaskStructureId } from '@/reboot/progression/livingWorlds';
import type { BuiltStructureScene, MaterialTone } from '@/reboot/components/monument3d/archKit';
import { buildSanctuary } from '@/reboot/components/monument3d/worlds/sanctuary';
import { buildLighthouse } from '@/reboot/components/monument3d/worlds/lighthouse';
import { buildWindmill } from '@/reboot/components/monument3d/worlds/windmill';
import { buildObservatory } from '@/reboot/components/monument3d/worlds/observatory';
import { buildPagoda } from '@/reboot/components/monument3d/worlds/pagoda';
import { buildAqueduct } from '@/reboot/components/monument3d/worlds/aqueduct';
import { buildBelfry } from '@/reboot/components/monument3d/worlds/belfry';

export type { BuiltStructureScene, MaterialTone };

export function buildStructureScene(
  structureId: TaskStructureId,
  pieceTones: MaterialTone[],
): BuiltStructureScene {
  switch (structureId) {
    case 'lighthouse':
      return buildLighthouse(pieceTones);
    case 'windmill':
      return buildWindmill(pieceTones);
    case 'observatory':
      return buildObservatory(pieceTones);
    case 'pagoda':
      return buildPagoda(pieceTones);
    case 'aqueduct':
      return buildAqueduct(pieceTones);
    case 'belfry':
      return buildBelfry(pieceTones);
    case 'sanctuary':
    default:
      return buildSanctuary(pieceTones);
  }
}
