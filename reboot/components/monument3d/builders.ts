import type { TaskStructureId } from '@/reboot/progression/livingWorlds';
import type { MonumentId } from '@/reboot/progression/almanacCatalog';
import type {
  BuiltMonumentScene,
  BuiltStructureScene,
  MaterialTone,
} from '@/reboot/components/monument3d/archKit';

// Legacy 7-structure builders (preserved for backwards compatibility until tests migrate)
import { buildSanctuary } from '@/reboot/components/monument3d/worlds/sanctuary';
import { buildLighthouse } from '@/reboot/components/monument3d/worlds/lighthouse';
import { buildWindmill } from '@/reboot/components/monument3d/worlds/windmill';
import { buildObservatory } from '@/reboot/components/monument3d/worlds/observatory';
import { buildPagoda } from '@/reboot/components/monument3d/worlds/pagoda';
import { buildAqueduct } from '@/reboot/components/monument3d/worlds/aqueduct';
import { buildBelfry } from '@/reboot/components/monument3d/worlds/belfry';

// 31 Calendar Architectural Monuments (Days 01-31)
import { buildDay01Sanctuary } from '@/reboot/components/monument3d/worlds/calendar/day01_sanctuary';
import { buildDay02StaveChapel } from '@/reboot/components/monument3d/worlds/calendar/day02_stave_chapel';
import { buildDay03CycladicCluster } from '@/reboot/components/monument3d/worlds/calendar/day03_cycladic_cluster';
import { buildDay04Ziggurat } from '@/reboot/components/monument3d/worlds/calendar/day04_ziggurat';
import { buildDay05Conservatory } from '@/reboot/components/monument3d/worlds/calendar/day05_conservatory';
import { buildDay06Lighthouse } from '@/reboot/components/monument3d/worlds/calendar/day06_lighthouse';
import { buildDay07RiadCourtyard } from '@/reboot/components/monument3d/worlds/calendar/day07_riad_courtyard';
import { buildDay08CliffMonastery } from '@/reboot/components/monument3d/worlds/calendar/day08_cliff_monastery';
import { buildDay09CanalRow } from '@/reboot/components/monument3d/worlds/calendar/day09_canal_row';
import { buildDay10RoseTreasury } from '@/reboot/components/monument3d/worlds/calendar/day10_rose_treasury';
import { buildDay11Windmill } from '@/reboot/components/monument3d/worlds/calendar/day11_windmill';
import { buildDay12LotusTemple } from '@/reboot/components/monument3d/worlds/calendar/day12_lotus_temple';
import { buildDay13DecoSpire } from '@/reboot/components/monument3d/worlds/calendar/day13_deco_spire';
import { buildDay14Watermill } from '@/reboot/components/monument3d/worlds/calendar/day14_watermill';
import { buildDay15IwanMadrasa } from '@/reboot/components/monument3d/worlds/calendar/day15_iwan_madrasa';
import { buildDay16Observatory } from '@/reboot/components/monument3d/worlds/calendar/day16_observatory';
import { buildDay17HanokPavilion } from '@/reboot/components/monument3d/worlds/calendar/day17_hanok_pavilion';
import { buildDay18RoundTower } from '@/reboot/components/monument3d/worlds/calendar/day18_round_tower';
import { buildDay19VenetianPalazzo } from '@/reboot/components/monument3d/worlds/calendar/day19_venetian_palazzo';
import { buildDay20AdobeMesa } from '@/reboot/components/monument3d/worlds/calendar/day20_adobe_mesa';
import { buildDay21Pagoda } from '@/reboot/components/monument3d/worlds/calendar/day21_pagoda';
import { buildDay22ByzantineBasilica } from '@/reboot/components/monument3d/worlds/calendar/day22_byzantine_basilica';
import { buildDay23IncaCitadel } from '@/reboot/components/monument3d/worlds/calendar/day23_inca_citadel';
import { buildDay24ClockTower } from '@/reboot/components/monument3d/worlds/calendar/day24_clock_tower';
import { buildDay25HighlandKeep } from '@/reboot/components/monument3d/worlds/calendar/day25_highland_keep';
import { buildDay26Aqueduct } from '@/reboot/components/monument3d/worlds/calendar/day26_aqueduct';
import { buildDay27TuscanCampanile } from '@/reboot/components/monument3d/worlds/calendar/day27_tuscan_campanile';
import { buildDay28Amphitheater } from '@/reboot/components/monument3d/worlds/calendar/day28_amphitheater';
import { buildDay29MudMosque } from '@/reboot/components/monument3d/worlds/calendar/day29_mud_mosque';
import { buildDay30AlpineChalet } from '@/reboot/components/monument3d/worlds/calendar/day30_alpine_chalet';
import { buildDay31Belfry } from '@/reboot/components/monument3d/worlds/calendar/day31_belfry';

// 22 Annual World Festival Monuments (Festivals 01-22)
import { buildFestNewYearsDay } from '@/reboot/components/monument3d/worlds/festivals/fest01_new_years_day';
import { buildFestValentinesDay } from '@/reboot/components/monument3d/worlds/festivals/fest02_valentines_day';
import { buildFestStPatricksDay } from '@/reboot/components/monument3d/worlds/festivals/fest03_st_patricks_day';
import { buildFestEarthDay } from '@/reboot/components/monument3d/worlds/festivals/fest04_earth_day';
import { buildFestHalloween } from '@/reboot/components/monument3d/worlds/festivals/fest05_halloween';
import { buildFestChristmasDay } from '@/reboot/components/monument3d/worlds/festivals/fest06_christmas_day';
import { buildFestNewYearsEve } from '@/reboot/components/monument3d/worlds/festivals/fest07_new_years_eve';
import { buildFestLunarNewYear } from '@/reboot/components/monument3d/worlds/festivals/fest08_lunar_new_year';
import { buildFestLanternFestival } from '@/reboot/components/monument3d/worlds/festivals/fest09_lantern_festival';
import { buildFestHoli } from '@/reboot/components/monument3d/worlds/festivals/fest10_holi';
import { buildFestNowruz } from '@/reboot/components/monument3d/worlds/festivals/fest11_nowruz';
import { buildFestEaster } from '@/reboot/components/monument3d/worlds/festivals/fest12_easter';
import { buildFestEidAlFitr } from '@/reboot/components/monument3d/worlds/festivals/fest13_eid_al_fitr';
import { buildFestEidAlAdha } from '@/reboot/components/monument3d/worlds/festivals/fest14_eid_al_adha';
import { buildFestSongkran } from '@/reboot/components/monument3d/worlds/festivals/fest15_songkran';
import { buildFestVesak } from '@/reboot/components/monument3d/worlds/festivals/fest16_vesak';
import { buildFestDragonBoat } from '@/reboot/components/monument3d/worlds/festivals/fest17_dragon_boat';
import { buildFestMidAutumn } from '@/reboot/components/monument3d/worlds/festivals/fest18_mid_autumn';
import { buildFestDiwali } from '@/reboot/components/monument3d/worlds/festivals/fest19_diwali';
import { buildFestDiaDeLosMuertos } from '@/reboot/components/monument3d/worlds/festivals/fest20_dia_de_los_muertos';
import { buildFestHanukkah } from '@/reboot/components/monument3d/worlds/festivals/fest21_hanukkah';
import { buildFestThanksgiving } from '@/reboot/components/monument3d/worlds/festivals/fest22_thanksgiving';

export type { BuiltMonumentScene, BuiltStructureScene, MaterialTone };

/**
 * Exhaustive registry of all 53 bespoke 3D Architectural Almanac monument builders
 * (31 Calendar Monuments + 22 World Festival Monuments).
 */
export const MONUMENT_BUILDERS: Record<MonumentId, () => BuiltMonumentScene> = {
  // 31 Calendar Monuments (Days 01-31)
  sanctuary: buildDay01Sanctuary,
  stave_chapel: buildDay02StaveChapel,
  cycladic_cluster: buildDay03CycladicCluster,
  ziggurat: buildDay04Ziggurat,
  conservatory: buildDay05Conservatory,
  lighthouse: buildDay06Lighthouse,
  riad_courtyard: buildDay07RiadCourtyard,
  cliff_monastery: buildDay08CliffMonastery,
  canal_row: buildDay09CanalRow,
  rose_treasury: buildDay10RoseTreasury,
  windmill: buildDay11Windmill,
  lotus_temple: buildDay12LotusTemple,
  deco_spire: buildDay13DecoSpire,
  watermill: buildDay14Watermill,
  iwan_madrasa: buildDay15IwanMadrasa,
  observatory: buildDay16Observatory,
  hanok_pavilion: buildDay17HanokPavilion,
  round_tower: buildDay18RoundTower,
  venetian_palazzo: buildDay19VenetianPalazzo,
  adobe_mesa: buildDay20AdobeMesa,
  pagoda: buildDay21Pagoda,
  byzantine_basilica: buildDay22ByzantineBasilica,
  inca_citadel: buildDay23IncaCitadel,
  clock_tower: buildDay24ClockTower,
  highland_keep: buildDay25HighlandKeep,
  aqueduct: buildDay26Aqueduct,
  tuscan_campanile: buildDay27TuscanCampanile,
  amphitheater: buildDay28Amphitheater,
  mud_mosque: buildDay29MudMosque,
  alpine_chalet: buildDay30AlpineChalet,
  belfry: buildDay31Belfry,

  // 22 Annual World Festival Monuments (Festivals 01-22)
  fest_new_years_day: buildFestNewYearsDay,
  fest_valentines_day: buildFestValentinesDay,
  fest_st_patricks_day: buildFestStPatricksDay,
  fest_earth_day: buildFestEarthDay,
  fest_halloween: buildFestHalloween,
  fest_christmas_day: buildFestChristmasDay,
  fest_new_years_eve: buildFestNewYearsEve,
  fest_lunar_new_year: buildFestLunarNewYear,
  fest_lantern_festival: buildFestLanternFestival,
  fest_holi: buildFestHoli,
  fest_nowruz: buildFestNowruz,
  fest_easter: buildFestEaster,
  fest_eid_al_fitr: buildFestEidAlFitr,
  fest_eid_al_adha: buildFestEidAlAdha,
  fest_songkran: buildFestSongkran,
  fest_vesak: buildFestVesak,
  fest_dragon_boat: buildFestDragonBoat,
  fest_mid_autumn: buildFestMidAutumn,
  fest_diwali: buildFestDiwali,
  fest_dia_de_los_muertos: buildFestDiaDeLosMuertos,
  fest_hanukkah: buildFestHanukkah,
  fest_thanksgiving: buildFestThanksgiving,
};

/**
 * Exhaustively constructs one of the 53 bespoke 16-stage + 4-embellishment
 * 3D architectural monument scenes.
 */
export function buildMonumentScene(monumentId: MonumentId): BuiltMonumentScene {
  const builder = MONUMENT_BUILDERS[monumentId];
  return builder();
}

/**
 * @deprecated Legacy 7-structure 6-tier builder preserved during transition.
 * Use `buildMonumentScene(monumentId)` for the 53-monument Architectural Almanac.
 */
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
