import * as THREE from 'three';
import { createSmoothRoundedBox, loftSmoothProfile, smoothMat } from '@/reboot/studio3d/sculptKit';
import {
  addPart,
  buildBumperPlate,
  buildPulleyWheel,
  buildUpholsteredPad,
  createEquipmentMaterials,
  setLinePts,
  type EquipmentMaterials,
} from '@/reboot/workout/studio3d/equipmentMaterials';
import {
  buildAssaultBike,
  buildCableCrossover,
  buildCaptainsChair,
  buildDeclineBench,
  buildHackSquat,
  buildHipMachine,
  buildLegExtMachine,
  buildPecDeck,
  buildPreacherBench,
  buildRomanChair,
  buildSeatedCalf,
  buildSeatedMachine,
  buildSkiErg,
  buildSmithRack,
  type AssaultBikeStation,
  type CableCrossoverStation,
  type CaptainsChairStation,
  type DeclineBenchStation,
  type HackSquatStation,
  type HipMachineStation,
  type LegExtMachineStation,
  type PecDeckStation,
  type PreacherBenchStation,
  type RomanChairStation,
  type SeatedCalfStation,
  type SeatedMachineStation,
  type SkiErgStation,
  type SmithRackStation,
} from '@/reboot/workout/studio3d/equipmentMachines';
import {
  buildAbWheel,
  buildAgilityCones,
  buildAgilityLadder,
  buildBalancePad,
  buildBattleRopes,
  buildDotMat,
  buildExtraKettlebell,
  buildEzBar,
  buildFoamRoller,
  buildGymRings,
  buildLacrosseBall,
  buildLandmine,
  buildMedicineBall,
  buildMiniHurdles,
  buildMobilityDowel,
  buildNordicAnchor,
  buildParallettes,
  buildPlyoBox,
  buildPressKit,
  buildProwlerSled,
  buildResistanceBand,
  buildSandbag,
  buildSlantBoard,
  buildStudioWall,
  buildSwissBall,
  buildTrapBar,
  buildTowel,
  buildTurfTrack,
  buildWeightPlate,
  buildWoodBlocks,
  buildYogaBlock,
  type AbWheelProp,
  type AgilityConesProp,
  type AgilityLadderProp,
  type BalancePadProp,
  type BattleRopesProp,
  type DotMatProp,
  type EzBarProp,
  type FoamRollerProp,
  type GymRingsProp,
  type LacrosseBallProp,
  type LandmineProp,
  type MedicineBallProp,
  type MiniHurdlesProp,
  type MobilityDowelProp,
  type NordicAnchorProp,
  type ParallettesProp,
  type PlyoBoxProp,
  type PressKitProp,
  type ProwlerSledProp,
  type ResistanceBandProp,
  type SandbagProp,
  type SlantBoardProp,
  type StudioWallProp,
  type SwissBallProp,
  type TrapBarProp,
  type TowelProp,
  type TurfTrackProp,
  type WeightPlateProp,
  type WoodBlocksProp,
  type YogaBlockProp,
} from '@/reboot/workout/studio3d/equipmentProps';
import {
  buildBandPost,
  buildBarTowels,
  buildCamberedBar,
  buildDipBelt,
  buildLandmineRowBars,
  buildPullAssist,
  buildPulldownMachine,
  buildWideNeutralBar,
  type BandPostProp,
  type CamberedBarProp,
  type LandmineRowBarsProp,
  type BarTowelsProp,
  type DipBeltProp,
  type PullAssistStation,
  type PulldownMachineStation,
  type WideNeutralBarProp,
} from '@/reboot/workout/studio3d/equipmentPullProps';
import { buildOddProps, type OddPropsStation } from '@/reboot/workout/studio3d/equipmentOddProps';
import {
  buildPressArmKit,
  type PressArmKitProp,
} from '@/reboot/workout/studio3d/equipmentPressArmProps';
import {
  buildCourtLines,
  buildHangingRope,
  buildPickleballPaddle,
  buildTennisRacket,
  type CourtLinesProp,
  type RacketProp,
} from '@/reboot/workout/studio3d/equipmentRacketProps';
import {
  buildFlagPole,
  buildHeavyClub,
  buildIndianClub,
  buildSteelMace,
  buildStrongmanYoke,
  type FlagPoleProp,
  type LeverProp,
  type StrongmanYokeProp,
} from '@/reboot/workout/studio3d/equipmentStrongman';
import {
  buildAxleBar,
  buildGhdBench,
  buildClothTails,
  buildHangboard,
  buildStallBars,
  buildWristCuffs,
  type AxleBarProp,
  type GhdBenchProp,
  type ClothTailsProp,
  type HangboardProp,
  type StallBarsProp,
  type WristCuffsProp,
} from '@/reboot/workout/studio3d/equipmentPullMore';
import {
  buildFlexBar,
  buildRolledTowel,
  type FlexBarProp,
  type RolledTowelProp,
} from '@/reboot/workout/studio3d/equipmentTendonProps';
import {
  buildBalletBarre,
  buildFloorSliders,
  buildMiniOverball,
  buildPilatesRing,
  buildSuspensionFootStraps,
  buildYogaStrap,
  type BalletBarreProp,
  type FloorSlidersProp,
  type MiniOverballProp,
  type PilatesRingProp,
  type SuspensionFootStrapsProp,
  type YogaStrapProp,
} from '@/reboot/workout/studio3d/equipmentYogaProps';
import {
  buildSlideBoard,
  buildStartingBlocks,
  type SlideBoardProp,
  type StartingBlocksProp,
} from '@/reboot/workout/studio3d/equipmentTrackProps';

/** Where the hips rest on `inclineBench`; its low and high settings turn about this point. */
export const INCLINE_HIP = { y: 0.472, z: 0.145 } as const;

export type LazyStations = {
  declineBench: DeclineBenchStation;
  preacherBench: PreacherBenchStation;
  smithRack: SmithRackStation;
  pecDeck: PecDeckStation;
  legExtMachine: LegExtMachineStation;
  hackSquat: HackSquatStation;
  hipMachine: HipMachineStation;
  romanChair: RomanChairStation;
  captainsChair: CaptainsChairStation;
  cableCrossover: CableCrossoverStation;
  seatedMachine: SeatedMachineStation;
  seatedCalf: SeatedCalfStation;
  assaultBike: AssaultBikeStation;
  skiErg: SkiErgStation;
  ezBar: EzBarProp;
  trapBar: TrapBarProp;
  landmine: LandmineProp;
  kettlebellR: { root: THREE.Group };
  plyoBox: PlyoBoxProp;
  /** Second box, for box-to-box jumps and seated starts. */
  plyoBoxB: PlyoBoxProp;
  resistanceBand: ResistanceBandProp;
  medicineBall: MedicineBallProp;
  weightPlate: WeightPlateProp;
  /** Second plate, for holding one in each hand */
  weightPlateR: WeightPlateProp;
  towel: TowelProp;
  abWheel: AbWheelProp;
  swissBall: SwissBallProp;
  gymRings: GymRingsProp;
  battleRopes: BattleRopesProp;
  prowlerSled: ProwlerSledProp;
  foamRoller: FoamRollerProp;
  studioWall: StudioWallProp;
  nordicAnchor: NordicAnchorProp;
  turfTrack: TurfTrackProp;
  agilityLadder: AgilityLadderProp;
  agilityCones: AgilityConesProp;
  miniHurdles: MiniHurdlesProp;
  dotMat: DotMatProp;
  slantBoard: SlantBoardProp;
  parallettes: ParallettesProp;
  balancePad: BalancePadProp;
  mobilityDowel: MobilityDowelProp;
  lacrosseBall: LacrosseBallProp;
  yogaBlock: YogaBlockProp;
  /** Second block, for one under each hand */
  yogaBlockR: YogaBlockProp;
  sandbag: SandbagProp;
  woodBlocks: WoodBlocksProp;
  pressKit: PressKitProp;
  pullAssist: PullAssistStation;
  barTowels: BarTowelsProp;
  dipBelt: DipBeltProp;
  camberedBar: CamberedBarProp;
  landmineRowBars: LandmineRowBarsProp;
  wideNeutralBar: WideNeutralBarProp;
  bandPost: BandPostProp;
  pulldownMachine: PulldownMachineStation;
  /** Specialty bars, strongman objects and everyday props; show them with `showOddPart`. */
  oddProps: OddPropsStation;
  pressArmKit: PressArmKitProp;
  tennisRacket: RacketProp;
  pickleballPaddle: RacketProp;
  hangingRope: RacketProp;
  courtLines: CourtLinesProp;
  steelMace: LeverProp;
  /** Second mace, for one in each hand */
  steelMaceR: LeverProp;
  heavyClub: LeverProp;
  indianClubL: LeverProp;
  indianClubR: LeverProp;
  strongmanYoke: StrongmanYokeProp;
  flagPole: FlagPoleProp;
  axleBar: AxleBarProp;
  ghdBench: GhdBenchProp;
  stallBars: StallBarsProp;
  hangboard: HangboardProp;
  wristCuffs: WristCuffsProp;
  clothTails: ClothTailsProp;
  flexBar: FlexBarProp;
  rolledTowel: RolledTowelProp;
  pilatesRing: PilatesRingProp;
  floorSliders: FloorSlidersProp;
  balletBarre: BalletBarreProp;
  yogaStrap: YogaStrapProp;
  miniOverball: MiniOverballProp;
  suspensionFootStraps: SuspensionFootStrapsProp;
  slideBoard: SlideBoardProp;
  startingBlocks: StartingBlocksProp;
};

export type LazyStationKey = keyof LazyStations;

/** Hand distance from the middle of `cableNeutralBar`. */
export const NEUTRAL_BAR_HALF_WIDTH = 0.21;

export type EquipmentSet = {
  root: THREE.Group;
  hideAll: () => void;
  /** Lazily constructs and activates a specialized commercial machine or prop on demand. */
  use: <K extends LazyStationKey>(key: K) => LazyStations[K];
  /** Eagerly builds all lazy stations (used by geometry validation tests). */
  ensureAllBuilt: () => void;
  /** Stations built so far, whether or not they are showing. */
  built: Partial<LazyStations>;
  flatBench: THREE.Group;
  /** Elevates flatBench cleanly on steel seal-row risers (+0.24m) or resets to standard 0.48m height in hideAll(). */
  setFlatBenchElevated: (elevated: boolean) => void;
  inclineBench: THREE.Group;
  /**
   * Switches inclineBench backrest between standard ~36° incline, ~75° upright shoulder-press
   * support, and the ~18° low and ~51° high settings (reset in hideAll).
   */
  setInclineBenchAngle: (mode: 'incline' | 'upright' | 'low' | 'high') => void;
  benchRack: THREE.Group;
  legCurlStation: THREE.Group;
  legCurlArm: THREE.Group;
  barbell: THREE.Group;
  dumbbellL: THREE.Group;
  dumbbellR: THREE.Group;
  kettlebell: THREE.Group;
  pullupRig: THREE.Group;
  dipBars: THREE.Group;
  cableTower: THREE.Group;
  cableStack: THREE.Mesh;
  cableStrands: THREE.Mesh[];
  cableHandle: THREE.Group;
  cableDHandle: THREE.Group;
  cableVGrip: THREE.Group;
  /** Shoulder-width bar with palms-facing grips. Its origin sits level with the hands. */
  cableNeutralBar: THREE.Group;
  /** Padded band worn on a limb, its axis along local Y. */
  cableCuff: THREE.Group;
  cableRope: THREE.Group;
  cableRopeLeft: THREE.Mesh;
  cableRopeRight: THREE.Mesh;
  cableRopeStopL: THREE.Mesh;
  cableRopeStopR: THREE.Mesh;
  latThighPad: THREE.Group;
  cableFootPlate: THREE.Group;
  floorMat: THREE.Mesh;
  calfBlock: THREE.Mesh;
  legPress: THREE.Group;
  legPressSled: THREE.Group;
  treadmill: THREE.Group;
  treadmillStripes: THREE.Mesh[];
  bike: THREE.Group;
  bikeWheel: THREE.Mesh;
  bikeCranks: THREE.Group;
  bikePedalL: THREE.Group;
  bikePedalR: THREE.Group;
  rower: THREE.Group;
  rowerSeat: THREE.Mesh;
  rowerHandle: THREE.Group;
  rowerChain: THREE.Line;
  jumpRopeLine: THREE.Line;
  jumpRopeHandleL: THREE.Group;
  jumpRopeHandleR: THREE.Group;
};

const ALL_LAZY_KEYS: readonly LazyStationKey[] = [
  'declineBench',
  'preacherBench',
  'smithRack',
  'pecDeck',
  'legExtMachine',
  'hackSquat',
  'hipMachine',
  'romanChair',
  'captainsChair',
  'cableCrossover',
  'seatedMachine',
  'seatedCalf',
  'assaultBike',
  'skiErg',
  'ezBar',
  'trapBar',
  'landmine',
  'kettlebellR',
  'plyoBox',
  'plyoBoxB',
  'resistanceBand',
  'medicineBall',
  'weightPlate',
  'weightPlateR',
  'towel',
  'abWheel',
  'swissBall',
  'gymRings',
  'battleRopes',
  'prowlerSled',
  'foamRoller',
  'studioWall',
  'nordicAnchor',
  'turfTrack',
  'agilityLadder',
  'agilityCones',
  'miniHurdles',
  'dotMat',
  'slantBoard',
  'parallettes',
  'balancePad',
  'mobilityDowel',
  'lacrosseBall',
  'yogaBlock',
  'yogaBlockR',
  'sandbag',
  'woodBlocks',
  'pressKit',
  'pullAssist',
  'barTowels',
  'dipBelt',
  'camberedBar',
  'landmineRowBars',
  'wideNeutralBar',
  'bandPost',
  'pulldownMachine',
  'oddProps',
  'pressArmKit',
  'tennisRacket',
  'pickleballPaddle',
  'hangingRope',
  'courtLines',
  'steelMace',
  'steelMaceR',
  'heavyClub',
  'indianClubL',
  'indianClubR',
  'strongmanYoke',
  'flagPole',
  'axleBar',
  'ghdBench',
  'stallBars',
  'hangboard',
  'wristCuffs',
  'clothTails',
  'flexBar',
  'rolledTowel',
  'pilatesRing',
  'floorSliders',
  'balletBarre',
  'yogaStrap',
  'miniOverball',
  'suspensionFootStraps',
  'slideBoard',
  'startingBlocks',
];

function createLazyStation<K extends LazyStationKey>(
  key: K,
  m: EquipmentMaterials,
): LazyStations[K] {
  switch (key) {
    case 'tennisRacket':
      return buildTennisRacket(m) as LazyStations[K];
    case 'hangingRope':
      return buildHangingRope(m) as LazyStations[K];
    case 'pickleballPaddle':
      return buildPickleballPaddle(m) as LazyStations[K];
    case 'courtLines':
      return buildCourtLines(m) as LazyStations[K];
    case 'declineBench':
      return buildDeclineBench(m) as LazyStations[K];
    case 'preacherBench':
      return buildPreacherBench(m) as LazyStations[K];
    case 'smithRack':
      return buildSmithRack(m) as LazyStations[K];
    case 'pecDeck':
      return buildPecDeck(m) as LazyStations[K];
    case 'legExtMachine':
      return buildLegExtMachine(m) as LazyStations[K];
    case 'hackSquat':
      return buildHackSquat(m) as LazyStations[K];
    case 'hipMachine':
      return buildHipMachine(m) as LazyStations[K];
    case 'romanChair':
      return buildRomanChair(m) as LazyStations[K];
    case 'captainsChair':
      return buildCaptainsChair(m) as LazyStations[K];
    case 'cableCrossover':
      return buildCableCrossover(m) as LazyStations[K];
    case 'seatedMachine':
      return buildSeatedMachine(m) as LazyStations[K];
    case 'seatedCalf':
      return buildSeatedCalf(m) as LazyStations[K];
    case 'assaultBike':
      return buildAssaultBike(m) as LazyStations[K];
    case 'skiErg':
      return buildSkiErg(m) as LazyStations[K];
    case 'ezBar':
      return buildEzBar(m) as LazyStations[K];
    case 'trapBar':
      return buildTrapBar(m) as LazyStations[K];
    case 'landmine':
      return buildLandmine(m) as LazyStations[K];
    case 'kettlebellR':
      return { root: buildExtraKettlebell(m) } as LazyStations[K];
    case 'plyoBox':
    case 'plyoBoxB':
      return buildPlyoBox(m) as LazyStations[K];
    case 'resistanceBand':
      return buildResistanceBand(m) as LazyStations[K];
    case 'medicineBall':
      return buildMedicineBall(m) as LazyStations[K];
    case 'weightPlate':
    case 'weightPlateR':
      return buildWeightPlate(m) as LazyStations[K];
    case 'towel':
      return buildTowel(m) as LazyStations[K];
    case 'abWheel':
      return buildAbWheel(m) as LazyStations[K];
    case 'swissBall':
      return buildSwissBall(m) as LazyStations[K];
    case 'gymRings':
      return buildGymRings(m) as LazyStations[K];
    case 'battleRopes':
      return buildBattleRopes(m) as LazyStations[K];
    case 'prowlerSled':
      return buildProwlerSled(m) as LazyStations[K];
    case 'foamRoller':
      return buildFoamRoller(m) as LazyStations[K];
    case 'studioWall':
      return buildStudioWall(m) as LazyStations[K];
    case 'nordicAnchor':
      return buildNordicAnchor(m) as LazyStations[K];
    case 'turfTrack':
      return buildTurfTrack(m) as LazyStations[K];
    case 'agilityLadder':
      return buildAgilityLadder(m) as LazyStations[K];
    case 'agilityCones':
      return buildAgilityCones(m) as LazyStations[K];
    case 'miniHurdles':
      return buildMiniHurdles(m) as LazyStations[K];
    case 'dotMat':
      return buildDotMat(m) as LazyStations[K];
    case 'slantBoard':
      return buildSlantBoard(m) as LazyStations[K];
    case 'parallettes':
      return buildParallettes(m) as LazyStations[K];
    case 'balancePad':
      return buildBalancePad(m) as LazyStations[K];
    case 'mobilityDowel':
      return buildMobilityDowel(m) as LazyStations[K];
    case 'lacrosseBall':
      return buildLacrosseBall(m) as LazyStations[K];
    case 'yogaBlock':
    case 'yogaBlockR':
      return buildYogaBlock(m) as LazyStations[K];
    case 'sandbag':
      return buildSandbag(m) as LazyStations[K];
    case 'woodBlocks':
      return buildWoodBlocks(m) as LazyStations[K];
    case 'pressKit':
      return buildPressKit(m) as LazyStations[K];
    case 'pullAssist':
      return buildPullAssist(m) as LazyStations[K];
    case 'barTowels':
      return buildBarTowels(m) as LazyStations[K];
    case 'dipBelt':
      return buildDipBelt(m) as LazyStations[K];
    case 'camberedBar':
      return buildCamberedBar(m) as LazyStations[K];
    case 'landmineRowBars':
      return buildLandmineRowBars(m) as LazyStations[K];
    case 'wideNeutralBar':
      return buildWideNeutralBar(m) as LazyStations[K];
    case 'bandPost':
      return buildBandPost(m) as LazyStations[K];
    case 'pulldownMachine':
      return buildPulldownMachine(m) as LazyStations[K];
    case 'oddProps':
      return buildOddProps(m) as LazyStations[K];
    case 'pressArmKit':
      return buildPressArmKit(m) as LazyStations[K];
    case 'steelMace':
    case 'steelMaceR':
      return buildSteelMace(m) as LazyStations[K];
    case 'heavyClub':
      return buildHeavyClub(m) as LazyStations[K];
    case 'indianClubL':
    case 'indianClubR':
      return buildIndianClub(m) as LazyStations[K];
    case 'strongmanYoke':
      return buildStrongmanYoke(m) as LazyStations[K];
    case 'flagPole':
      return buildFlagPole(m) as LazyStations[K];
    case 'ghdBench':
      return buildGhdBench(m) as LazyStations[K];
    case 'axleBar':
      return buildAxleBar(m) as LazyStations[K];
    case 'stallBars':
      return buildStallBars(m) as LazyStations[K];
    case 'hangboard':
      return buildHangboard(m) as LazyStations[K];
    case 'wristCuffs':
      return buildWristCuffs(m) as LazyStations[K];
    case 'clothTails':
      return buildClothTails(m) as LazyStations[K];
    case 'flexBar':
      return buildFlexBar(m) as LazyStations[K];
    case 'rolledTowel':
      return buildRolledTowel(m) as LazyStations[K];
    case 'pilatesRing':
      return buildPilatesRing(m) as LazyStations[K];
    case 'floorSliders':
      return buildFloorSliders(m) as LazyStations[K];
    case 'balletBarre':
      return buildBalletBarre(m) as LazyStations[K];
    case 'yogaStrap':
      return buildYogaStrap(m) as LazyStations[K];
    case 'miniOverball':
      return buildMiniOverball(m) as LazyStations[K];
    case 'suspensionFootStraps':
      return buildSuspensionFootStraps(m) as LazyStations[K];
    case 'slideBoard':
      return buildSlideBoard(m) as LazyStations[K];
    case 'startingBlocks':
      return buildStartingBlocks(m) as LazyStations[K];
  }
}

/**
 * Builds the realistic smooth-shaded commercial gym studio platform + core
 * gym hardware + on-demand lazily-cached specialized commercial machines & props.
 */
export function buildStudioEquipment(isDarkTheme: boolean): EquipmentSet {
  const root = new THREE.Group();
  const mats = createEquipmentMaterials(isDarkTheme);
  const {
    steelMat,
    steelDarkMat,
    rubberMat,
    chromeMat,
    knurlMat,
    padMat,
    padBolsterMat,
    stitchMat,
    plateCoralMat,
    plateDarkMat,
    ropeMat,
    brassMat,
    screenGlowMat,
    matFloorMat,
    matTrimMat,
    woodMat,
    cableMat,
  } = mats;

  // =========================================================================
  // 0. ARCHITECTURAL COMMERCIAL GYM PLATFORM (Smooth Stone Plinth + Athletic Deck)
  // =========================================================================
  const podiumMainMat = smoothMat(isDarkTheme ? '#21273E' : '#EAE1D0', 0.84, 0.04);
  const podiumSkirtMat = smoothMat(isDarkTheme ? '#151A2C' : '#D4C7B1', 0.88, 0.04);
  const trainingDeckMat = smoothMat(isDarkTheme ? '#181E31' : '#DFD4C0', 0.86, 0.03);
  const trimRingMat = isDarkTheme ? smoothMat('#47557D', 0.42, 0.52) : brassMat;

  addPart(
    root,
    new THREE.CylinderGeometry(1.94, 2.04, 0.14, 36),
    podiumSkirtMat,
    0,
    -0.15,
    0,
    0,
    0,
    0,
    false,
    true,
  );
  addPart(
    root,
    new THREE.CylinderGeometry(1.84, 1.92, 0.1, 36),
    podiumMainMat,
    0,
    -0.05,
    0,
    0,
    0,
    0,
    false,
    true,
  );
  addPart(
    root,
    new THREE.CylinderGeometry(1.24, 1.26, 0.012, 36),
    trainingDeckMat,
    0,
    -0.002,
    0,
    0,
    0,
    0,
    false,
    true,
  );
  addPart(
    root,
    new THREE.RingGeometry(1.245, 1.282, 48),
    trimRingMat,
    0,
    0.005,
    0,
    -Math.PI / 2,
    0,
    0,
    false,
    true,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    addPart(
      root,
      createSmoothRoundedBox(0.028, 0.005, 0.11, 0.002, 1),
      trimRingMat,
      Math.sin(a) * 1.38,
      0.004,
      Math.cos(a) * 1.38,
      0,
      a,
      0,
      false,
      true,
    );
  }
  addPart(
    root,
    new THREE.RingGeometry(1.76, 1.795, 48),
    isDarkTheme ? steelDarkMat : smoothMat('#D5C8B3', 0.86, 0.04),
    0,
    0.003,
    0,
    -Math.PI / 2,
    0,
    0,
    false,
    true,
  );

  // =========================================================================
  // 1. COMMERCIAL FLAT BENCH (top surface at y = 0.44, oriented along Z -0.62..+0.58)
  // =========================================================================
  const flatBench = new THREE.Group();
  const fbPad = buildUpholsteredPad(0.32, 0.084, 1.22, padMat, padBolsterMat, stitchMat);
  fbPad.position.set(0, 0.398, -0.02);
  flatBench.add(fbPad);
  addPart(
    flatBench,
    createSmoothRoundedBox(0.082, 0.068, 1.06, 0.012, 2),
    steelMat,
    0,
    0.326,
    -0.02,
  );
  for (const lz of [-0.46, 0.42]) {
    addPart(flatBench, createSmoothRoundedBox(0.07, 0.31, 0.07, 0.01, 2), steelMat, 0, 0.175, lz);
    addPart(
      flatBench,
      createSmoothRoundedBox(0.044, 0.14, 0.044, 0.006, 2),
      steelDarkMat,
      0,
      0.26,
      lz + (lz < 0 ? 0.07 : -0.07),
      lz < 0 ? 0.65 : -0.65,
    );
    addPart(
      flatBench,
      createSmoothRoundedBox(0.42, 0.044, 0.074, 0.009, 2),
      steelMat,
      0,
      0.026,
      lz,
    );
    for (const fx of [-0.21, 0.21]) {
      addPart(
        flatBench,
        createSmoothRoundedBox(0.056, 0.052, 0.088, 0.009, 2),
        rubberMat,
        fx,
        0.026,
        lz,
      );
    }
  }
  const fbHandle = new THREE.CylinderGeometry(0.012, 0.012, 0.14, 12);
  fbHandle.rotateZ(Math.PI / 2);
  addPart(flatBench, fbHandle, chromeMat, 0, 0.064, 0.51);
  // Commercial steel seal-row riser blocks seated under bench legs when elevated (+0.24m)
  const sealRowRisers = new THREE.Group();
  for (const lz of [-0.46, 0.42]) {
    addPart(
      sealRowRisers,
      createSmoothRoundedBox(0.5, 0.24, 0.18, 0.01, 2),
      steelDarkMat,
      0,
      -0.12,
      lz,
    );
    addPart(
      sealRowRisers,
      createSmoothRoundedBox(0.52, 0.02, 0.2, 0.005, 1),
      stitchMat,
      0,
      -0.23,
      lz,
    );
  }
  sealRowRisers.visible = false;
  flatBench.add(sealRowRisers);
  const setFlatBenchElevated = (elevated: boolean) => {
    sealRowRisers.visible = elevated;
    flatBench.position.y = elevated ? 0.24 : 0;
  };
  root.add(flatBench);

  // =========================================================================
  // 1B. OLYMPIC BENCH PRESS RACK UPRIGHTS
  // =========================================================================
  const benchRack = new THREE.Group();
  for (const sx of [-0.54, 0.54]) {
    addPart(
      benchRack,
      createSmoothRoundedBox(0.085, 0.048, 0.72, 0.008, 2),
      steelDarkMat,
      sx,
      0.024,
      -0.34,
    );
    for (const fz of [-0.68, 0.0]) {
      addPart(
        benchRack,
        createSmoothRoundedBox(0.098, 0.036, 0.08, 0.006, 2),
        rubberMat,
        sx,
        0.018,
        fz,
      );
    }
    addPart(
      benchRack,
      createSmoothRoundedBox(0.068, 1.36, 0.068, 0.01, 2),
      steelMat,
      sx,
      0.68,
      -0.46,
      0.06,
    );
    addPart(
      benchRack,
      createSmoothRoundedBox(0.022, 0.78, 0.022, 0.004, 2),
      chromeMat,
      sx,
      0.96,
      -0.425,
      0.06,
    );
    for (const jy of [0.94, 1.24]) {
      const jz = jy > 1.0 ? -0.4 : -0.42;
      addPart(
        benchRack,
        createSmoothRoundedBox(0.046, 0.026, 0.1, 0.005, 2),
        steelDarkMat,
        sx,
        jy,
        jz + 0.04,
      );
      addPart(
        benchRack,
        createSmoothRoundedBox(0.046, 0.055, 0.022, 0.004, 2),
        stitchMat,
        sx,
        jy + 0.024,
        jz + 0.082,
      );
    }
    addPart(
      benchRack,
      createSmoothRoundedBox(0.042, 0.038, 0.34, 0.006, 2),
      steelDarkMat,
      sx,
      0.54,
      -0.29,
    );
    addPart(
      benchRack,
      createSmoothRoundedBox(0.044, 0.012, 0.32, 0.003, 1),
      rubberMat,
      sx,
      0.562,
      -0.29,
    );
    addPart(
      benchRack,
      createSmoothRoundedBox(0.046, 0.42, 0.046, 0.006, 2),
      steelDarkMat,
      sx,
      0.22,
      -0.55,
      -0.55,
    );
  }
  addPart(
    benchRack,
    createSmoothRoundedBox(1.14, 0.054, 0.064, 0.008, 2),
    steelMat,
    0,
    0.045,
    -0.56,
  );
  root.add(benchRack);

  // =========================================================================
  // 1C. PIVOTING LYING LEG-CURL LEVER STATION
  // =========================================================================
  const legCurlStation = new THREE.Group();
  addPart(
    legCurlStation,
    createSmoothRoundedBox(0.56, 0.044, 0.28, 0.008, 2),
    steelDarkMat,
    0,
    0.022,
    -0.46,
  );
  for (const sx of [-0.24, 0.24]) {
    addPart(
      legCurlStation,
      createSmoothRoundedBox(0.052, 0.54, 0.058, 0.008, 2),
      steelMat,
      sx,
      0.29,
      -0.44,
    );
    const cam = new THREE.CylinderGeometry(0.062, 0.062, 0.042, 20);
    cam.rotateZ(Math.PI / 2);
    addPart(legCurlStation, cam, steelDarkMat, sx, 0.54, -0.44);
    const bolt = new THREE.CylinderGeometry(0.024, 0.024, 0.054, 14);
    bolt.rotateZ(Math.PI / 2);
    addPart(legCurlStation, bolt, chromeMat, sx, 0.54, -0.44);
  }
  const legCurlArm = new THREE.Group();
  legCurlArm.position.set(0, 0.54, -0.44);
  for (const sx of [-0.21, 0.21]) {
    // Angled side-bars connect pivot center (0, 0, 0) directly into roller shaft (0, 0.048, -0.34)
    addPart(
      legCurlArm,
      createSmoothRoundedBox(0.032, 0.042, 0.35, 0.006, 2),
      chromeMat,
      sx,
      0.024,
      -0.17,
      0.14,
    );
  }
  const rollerShaft = new THREE.CylinderGeometry(0.015, 0.015, 0.46, 12);
  rollerShaft.rotateZ(Math.PI / 2);
  addPart(legCurlArm, rollerShaft, chromeMat, 0, 0.048, -0.34);
  const rollerPad = new THREE.CylinderGeometry(0.046, 0.046, 0.38, 20);
  rollerPad.rotateZ(Math.PI / 2);
  addPart(legCurlArm, rollerPad, padMat, 0, 0.048, -0.34);
  for (const rx of [-0.192, 0.192]) {
    const cap = new THREE.CylinderGeometry(0.047, 0.047, 0.014, 18);
    cap.rotateZ(Math.PI / 2);
    addPart(legCurlArm, cap, stitchMat, rx, 0.048, -0.34);
  }
  legCurlStation.add(legCurlArm);
  root.add(legCurlStation);

  // =========================================================================
  // 2. INCLINE BENCH
  // =========================================================================
  const inclineBench = new THREE.Group();
  const ibSeat = buildUpholsteredPad(0.32, 0.078, 0.36, padMat, padBolsterMat, stitchMat);
  ibSeat.position.set(0, 0.4, 0.24);
  ibSeat.rotation.x = -0.18;
  inclineBench.add(ibSeat);
  const ibBack = buildUpholsteredPad(0.32, 0.08, 0.84, padMat, padBolsterMat, stitchMat);
  ibBack.position.set(0, 0.68, -0.22);
  ibBack.rotation.x = 0.62;
  inclineBench.add(ibBack);
  addPart(inclineBench, createSmoothRoundedBox(0.105, 0.052, 1.06, 0.01, 2), steelMat, 0, 0.032, 0);
  for (const lz of [-0.48, 0.48]) {
    addPart(
      inclineBench,
      createSmoothRoundedBox(0.46, 0.048, 0.074, 0.009, 2),
      steelMat,
      0,
      0.028,
      lz,
    );
    for (const fx of [-0.22, 0.22]) {
      addPart(
        inclineBench,
        createSmoothRoundedBox(0.055, 0.056, 0.088, 0.009, 2),
        rubberMat,
        fx,
        0.029,
        lz,
      );
    }
  }
  for (const wx of [-0.14, 0.14]) {
    const wheel = new THREE.CylinderGeometry(0.042, 0.042, 0.022, 16);
    wheel.rotateZ(Math.PI / 2);
    addPart(inclineBench, wheel, rubberMat, wx, 0.042, -0.53);
  }
  addPart(inclineBench, createSmoothRoundedBox(0.07, 0.36, 0.07, 0.01, 2), steelMat, 0, 0.2, 0.24);
  const ibRearPost = addPart(
    inclineBench,
    createSmoothRoundedBox(0.066, 0.66, 0.066, 0.01, 2),
    steelMat,
    0,
    0.36,
    -0.28,
    -0.08,
  );
  addPart(
    inclineBench,
    createSmoothRoundedBox(0.035, 0.04, 0.44, 0.005, 2),
    chromeMat,
    0,
    0.11,
    -0.14,
  );
  const ibStrut = addPart(
    inclineBench,
    new THREE.CylinderGeometry(0.015, 0.015, 0.5, 12),
    chromeMat,
    0,
    0.355,
    -0.125,
    -0.18,
  );
  const setInclineBenchAngle = (mode: 'incline' | 'upright' | 'low' | 'high') => {
    ibRearPost.scale.y = 1;
    if (mode === 'low' || mode === 'high') {
      // The backrest swings about the hips, where a body on the standard incline is hinged
      const turn = mode === 'low' ? -0.3 : 0.27;
      const low = mode === 'low';
      const [dy, dz] = [0.68 - INCLINE_HIP.y, -0.22 - INCLINE_HIP.z];
      ibBack.position.set(
        0,
        INCLINE_HIP.y + dy * Math.cos(turn) - dz * Math.sin(turn),
        INCLINE_HIP.z + dy * Math.sin(turn) + dz * Math.cos(turn),
      );
      ibBack.rotation.x = 0.62 + turn;
      ibRearPost.position.set(0, low ? 0.29 : 0.4, low ? -0.3 : -0.25);
      ibRearPost.rotation.x = low ? -0.08 : 0.04;
      ibRearPost.scale.y = low ? 0.78 : 1.12;
      ibStrut.position.set(0, low ? 0.31 : 0.36, low ? -0.14 : -0.11);
      ibStrut.rotation.x = low ? -0.3 : -0.1;
    } else if (mode === 'upright') {
      // ~75° seated shoulder-press backrest matching seated spine at lean=-0.26 rad, pelvis=(0,0.53,0.12)
      ibBack.position.set(0, 0.78, -0.075);
      ibBack.rotation.x = 1.31;
      ibRearPost.position.set(0, 0.36, -0.19);
      ibRearPost.rotation.x = 0.24;
      ibStrut.position.set(0, 0.36, -0.09);
      ibStrut.rotation.x = 0.08;
    } else {
      ibBack.position.set(0, 0.68, -0.22);
      ibBack.rotation.x = 0.62;
      ibRearPost.position.set(0, 0.36, -0.28);
      ibRearPost.rotation.x = -0.08;
      ibStrut.position.set(0, 0.355, -0.125);
      ibStrut.rotation.x = -0.18;
    }
  };
  root.add(inclineBench);

  // =========================================================================
  // 3. CALIBRATED OLYMPIC BARBELL
  // =========================================================================
  const barbell = new THREE.Group();
  const shaft = new THREE.CylinderGeometry(0.016, 0.016, 1.24, 18);
  shaft.rotateZ(Math.PI / 2);
  addPart(barbell, shaft, chromeMat);
  for (const kx of [-0.34, 0, 0.34]) {
    const kLen = kx === 0 ? 0.14 : 0.28;
    const knurl = new THREE.CylinderGeometry(0.0172, 0.0172, kLen, 18);
    knurl.rotateZ(Math.PI / 2);
    addPart(barbell, knurl, knurlMat, kx, 0, 0, 0, 0, 0, false, true);
  }
  for (const side of [-1, 1]) {
    const sleeve = new THREE.CylinderGeometry(0.025, 0.025, 0.34, 18);
    sleeve.rotateZ(Math.PI / 2);
    addPart(barbell, sleeve, chromeMat, side * 0.77, 0, 0);
    const flange = new THREE.CylinderGeometry(0.039, 0.039, 0.026, 18);
    flange.rotateZ(Math.PI / 2);
    addPart(barbell, flange, knurlMat, side * 0.615, 0, 0);
    const bigPlate = buildBumperPlate(0.205, 0.054, plateCoralMat, chromeMat);
    bigPlate.position.x = side * 0.675;
    barbell.add(bigPlate);
    const medPlate = buildBumperPlate(0.158, 0.042, plateDarkMat, chromeMat);
    medPlate.position.x = side * 0.742;
    barbell.add(medPlate);
    const collar = new THREE.CylinderGeometry(0.038, 0.038, 0.036, 16);
    collar.rotateZ(Math.PI / 2);
    addPart(barbell, collar, stitchMat, side * 0.79, 0, 0);
  }
  root.add(barbell);

  // =========================================================================
  // 4. COMMERCIAL RUBBER-COATED HEX DUMBBELLS (L & R)
  // =========================================================================
  const makeDumbbell = () => {
    const g = new THREE.Group();
    const gripGeo = loftSmoothProfile(
      [
        { y: -0.094, rx: 0.015, rz: 0.015 },
        { y: -0.04, rx: 0.0185, rz: 0.0185 },
        { y: 0, rx: 0.0205, rz: 0.0205 },
        { y: 0.04, rx: 0.0185, rz: 0.0185 },
        { y: 0.094, rx: 0.015, rz: 0.015 },
      ],
      16,
    );
    gripGeo.rotateZ(Math.PI / 2);
    addPart(g, gripGeo, chromeMat);
    for (const s of [-1, 1]) {
      const headGeo = loftSmoothProfile(
        [
          { y: -0.042, rx: 0.058, rz: 0.058 },
          { y: -0.028, rx: 0.074, rz: 0.074 },
          { y: 0.028, rx: 0.074, rz: 0.074 },
          { y: 0.042, rx: 0.058, rz: 0.058 },
        ],
        12,
      );
      headGeo.rotateZ(Math.PI / 2);
      addPart(g, headGeo, plateDarkMat, s * 0.112, 0, 0);
      const cap = new THREE.CylinderGeometry(0.036, 0.04, 0.01, 16);
      cap.rotateZ(Math.PI / 2);
      addPart(g, cap, plateCoralMat, s * 0.155, 0, 0, 0, 0, 0, false, true);
    }
    root.add(g);
    return g;
  };
  const dumbbellL = makeDumbbell();
  const dumbbellR = makeDumbbell();

  // =========================================================================
  // 5. COMPETITION CAST-IRON KETTLEBELL
  // =========================================================================
  const kettlebell = buildExtraKettlebell(mats);
  root.add(kettlebell);

  // =========================================================================
  // 6. COMMERCIAL POWER-RACK PULL-UP GANTRY
  // =========================================================================
  const pullupRig = new THREE.Group();
  for (const sx of [-0.66, 0.66]) {
    addPart(pullupRig, createSmoothRoundedBox(0.08, 2.34, 0.08, 0.012, 2), steelMat, sx, 1.17, 0);
    addPart(
      pullupRig,
      createSmoothRoundedBox(0.16, 0.048, 0.78, 0.009, 2),
      steelDarkMat,
      sx,
      0.026,
      0,
    );
    for (const fz of [-0.36, 0.36]) {
      addPart(
        pullupRig,
        createSmoothRoundedBox(0.18, 0.032, 0.1, 0.007, 2),
        rubberMat,
        sx,
        0.016,
        fz,
      );
    }
    for (const fz of [-0.14, 0.14]) {
      addPart(
        pullupRig,
        createSmoothRoundedBox(0.042, 0.26, 0.042, 0.006, 2),
        steelDarkMat,
        sx,
        0.14,
        fz,
        fz > 0 ? -0.68 : 0.68,
      );
    }
    addPart(
      pullupRig,
      createSmoothRoundedBox(0.044, 0.34, 0.044, 0.006, 2),
      stitchMat,
      sx + (sx < 0 ? 0.13 : -0.13),
      2.06,
      0,
      0,
      0,
      sx < 0 ? -0.78 : 0.78,
    );
    addPart(pullupRig, createSmoothRoundedBox(0.09, 0.034, 0.09, 0.006, 2), rubberMat, sx, 2.35, 0);
  }
  const topBar = new THREE.CylinderGeometry(0.02, 0.02, 1.38, 18);
  topBar.rotateZ(Math.PI / 2);
  addPart(pullupRig, topBar, chromeMat, 0, 2.22, 0);
  for (const gx of [-0.34, 0.34]) {
    const grip = new THREE.CylinderGeometry(0.024, 0.024, 0.25, 18);
    grip.rotateZ(Math.PI / 2);
    addPart(pullupRig, grip, rubberMat, gx, 2.22, 0);
  }
  for (const hx of [-0.22, 0.22]) {
    const horn = new THREE.CylinderGeometry(0.017, 0.017, 0.22, 14);
    horn.rotateX(Math.PI / 2);
    addPart(pullupRig, horn, chromeMat, hx, 2.22, 0.11);
    const hornGrip = new THREE.CylinderGeometry(0.022, 0.022, 0.14, 14);
    hornGrip.rotateX(Math.PI / 2);
    addPart(pullupRig, hornGrip, rubberMat, hx, 2.22, 0.13);
  }
  root.add(pullupRig);

  // =========================================================================
  // 7. COMMERCIAL PARALLEL DIP STATION
  // =========================================================================
  const dipBars = new THREE.Group();
  for (const sx of [-0.3, 0.3]) {
    const rail = new THREE.CylinderGeometry(0.021, 0.021, 0.92, 18);
    rail.rotateX(Math.PI / 2);
    addPart(dipBars, rail, chromeMat, sx, 1.14, 0);
    const grip = new THREE.CylinderGeometry(0.025, 0.025, 0.44, 18);
    grip.rotateX(Math.PI / 2);
    addPart(dipBars, grip, rubberMat, sx, 1.14, 0.04);
    for (const ez of [-0.46, 0.46]) {
      const cap = new THREE.CylinderGeometry(0.023, 0.023, 0.024, 14);
      cap.rotateX(Math.PI / 2);
      addPart(dipBars, cap, stitchMat, sx, 1.14, ez);
    }
    for (const sz of [-0.39, 0.39]) {
      addPart(
        dipBars,
        createSmoothRoundedBox(0.056, 1.12, 0.056, 0.009, 2),
        steelMat,
        sx + (sx > 0 ? 0.025 : -0.025),
        0.57,
        sz,
        0,
        0,
        sx > 0 ? 0.045 : -0.045,
      );
      addPart(
        dipBars,
        createSmoothRoundedBox(0.036, 0.14, 0.036, 0.006, 2),
        steelDarkMat,
        sx,
        1.06,
        sz + (sz < 0 ? 0.06 : -0.06),
        sz < 0 ? 0.72 : -0.72,
      );
    }
    addPart(
      dipBars,
      createSmoothRoundedBox(0.1, 0.044, 0.98, 0.009, 2),
      steelDarkMat,
      sx + (sx > 0 ? 0.05 : -0.05),
      0.024,
      0,
    );
    for (const fz of [-0.45, 0.45]) {
      addPart(
        dipBars,
        createSmoothRoundedBox(0.12, 0.036, 0.09, 0.007, 2),
        rubberMat,
        sx + (sx > 0 ? 0.05 : -0.05),
        0.018,
        fz,
      );
    }
  }
  addPart(dipBars, createSmoothRoundedBox(0.7, 0.046, 0.068, 0.009, 2), steelMat, 0, 0.028, -0.39);
  addPart(
    dipBars,
    createSmoothRoundedBox(0.64, 0.04, 0.044, 0.007, 2),
    steelDarkMat,
    0,
    0.16,
    -0.39,
  );
  root.add(dipBars);

  // =========================================================================
  // 8. COMMERCIAL CABLE TOWER + SWAPPABLE ATTACHMENTS
  // =========================================================================
  const cableTower = new THREE.Group();
  for (const sx of [-0.34, 0.34]) {
    addPart(
      cableTower,
      createSmoothRoundedBox(0.062, 2.18, 0.062, 0.01, 2),
      steelMat,
      sx,
      1.09,
      1.08,
    );
  }
  for (const gx of [-0.14, 0.14]) {
    addPart(
      cableTower,
      new THREE.CylinderGeometry(0.011, 0.011, 2.08, 14),
      chromeMat,
      gx,
      1.07,
      1.08,
    );
  }
  addPart(
    cableTower,
    createSmoothRoundedBox(0.78, 0.095, 0.22, 0.014, 2),
    steelDarkMat,
    0,
    2.17,
    1.06,
  );
  addPart(
    cableTower,
    createSmoothRoundedBox(0.8, 0.065, 0.48, 0.012, 2),
    steelDarkMat,
    0,
    0.034,
    1.08,
  );
  addPart(cableTower, createSmoothRoundedBox(0.64, 0.04, 0.05, 0.007, 2), steelMat, 0, 0.92, 1.13);
  addPart(cableTower, createSmoothRoundedBox(0.068, 0.068, 0.42, 0.01, 2), steelMat, 0, 2.12, 0.88);
  const topPulley = buildPulleyWheel(0.062, steelDarkMat, plateDarkMat, chromeMat);
  topPulley.position.set(0, 2.06, 0.76);
  cableTower.add(topPulley);
  const stackPulley = buildPulleyWheel(0.052, steelDarkMat, plateDarkMat, chromeMat);
  stackPulley.position.set(0, 2.06, 1.06);
  cableTower.add(stackPulley);
  addPart(
    cableTower,
    new THREE.CylinderGeometry(0.0065, 0.0065, 1.55, 10),
    chromeMat,
    0,
    1.28,
    1.08,
    0,
    0,
    0,
    false,
    false,
  );
  // Slim front vertical pulley adjustment rail connecting mid/low/floor pulleys cleanly to base & boom
  addPart(
    cableTower,
    createSmoothRoundedBox(0.046, 2.08, 0.024, 0.005, 2),
    steelMat,
    0,
    1.08,
    0.995,
  );
  addPart(
    cableTower,
    createSmoothRoundedBox(0.018, 2.04, 0.008, 0.002, 1),
    chromeMat,
    0,
    1.08,
    0.982,
    0,
    0,
    0,
    false,
    true,
  );
  for (const py of [1.46, 0.72, 0.2]) {
    addPart(
      cableTower,
      createSmoothRoundedBox(0.056, 0.064, 0.036, 0.005, 2),
      steelDarkMat,
      0,
      py,
      0.995,
    );
  }
  const midPulley = buildPulleyWheel(0.052, steelDarkMat, plateDarkMat, chromeMat);
  midPulley.position.set(0, 1.46, 0.98);
  cableTower.add(midPulley);
  const lowPulley = buildPulleyWheel(0.052, steelDarkMat, plateDarkMat, chromeMat);
  lowPulley.position.set(0, 0.72, 0.98);
  cableTower.add(lowPulley);
  const floorPulley = buildPulleyWheel(0.048, steelDarkMat, plateDarkMat, chromeMat);
  floorPulley.position.set(0, 0.2, 0.98);
  cableTower.add(floorPulley);

  // Weight stack positioned so bottom plate stays >= 0.091m (cleanly above base top 0.067m) even at y=0.36
  const cableStack = new THREE.Mesh(
    createSmoothRoundedBox(0.38, 0.038, 0.14, 0.006, 2),
    plateCoralMat,
  );
  cableStack.position.set(0, 0.36, 1.08);
  cableStack.castShadow = true;
  cableStack.receiveShadow = true;
  for (const py of [0.042, 0.084]) {
    addPart(
      cableStack,
      createSmoothRoundedBox(0.38, 0.034, 0.14, 0.005, 2),
      plateDarkMat,
      0,
      py,
      0,
    );
  }
  for (let i = 0; i < 6; i++) {
    const py = -0.042 * (i + 1);
    const pMat = i === 0 || i === 3 ? plateCoralMat : plateDarkMat;
    addPart(cableStack, createSmoothRoundedBox(0.38, 0.034, 0.14, 0.005, 2), pMat, 0, py, 0);
  }
  const selPin = new THREE.CylinderGeometry(0.014, 0.014, 0.026, 14);
  selPin.rotateX(Math.PI / 2);
  addPart(cableStack, selPin, brassMat, 0.08, -0.084, -0.074, 0, 0, 0, false, false);
  cableTower.add(cableStack);

  const cableStrands: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1, 10), cableMat);
    strand.visible = false;
    cableTower.add(strand);
    cableStrands.push(strand);
  }

  const cuffMat = rubberMat.clone();
  cuffMat.side = THREE.DoubleSide;

  const cableHandle = new THREE.Group();
  const chCenter = new THREE.CylinderGeometry(0.015, 0.015, 0.44, 14);
  chCenter.rotateZ(Math.PI / 2);
  addPart(cableHandle, chCenter, chromeMat);
  for (const sx of [-1, 1]) {
    const wing = new THREE.CylinderGeometry(0.016, 0.016, 0.19, 14);
    wing.rotateZ(Math.PI / 2 + sx * -0.28);
    addPart(cableHandle, wing, rubberMat, sx * 0.295, -0.025, 0);
    const endCap = new THREE.CylinderGeometry(0.021, 0.021, 0.018, 14);
    endCap.rotateZ(Math.PI / 2 + sx * -0.28);
    addPart(cableHandle, endCap, stitchMat, sx * 0.38, -0.05, 0);
  }
  addPart(cableHandle, new THREE.TorusGeometry(0.023, 0.0055, 8, 16), chromeMat, 0, 0.032, 0);
  cableTower.add(cableHandle);

  const cableVGrip = new THREE.Group();
  for (const sx of [-1, 1]) {
    addPart(
      cableVGrip,
      new THREE.CylinderGeometry(0.016, 0.016, 0.14, 14),
      rubberMat,
      sx * 0.095,
      0,
      0,
    );
    addPart(
      cableVGrip,
      createSmoothRoundedBox(0.016, 0.026, 0.15, 0.004, 2),
      chromeMat,
      sx * 0.05,
      0,
      0.06,
      0,
      sx * -0.58,
    );
    for (const ey of [-0.072, 0.072]) {
      addPart(
        cableVGrip,
        new THREE.CylinderGeometry(0.02, 0.02, 0.014, 14),
        stitchMat,
        sx * 0.095,
        ey,
        0,
      );
    }
  }
  addPart(
    cableVGrip,
    new THREE.TorusGeometry(0.02, 0.005, 8, 16),
    chromeMat,
    0,
    0,
    0.13,
    0,
    Math.PI / 2,
  );
  cableTower.add(cableVGrip);

  const cableNeutralBar = new THREE.Group();
  const nbShaft = new THREE.CylinderGeometry(0.014, 0.014, NEUTRAL_BAR_HALF_WIDTH * 2 + 0.04, 14);
  nbShaft.rotateZ(Math.PI / 2);
  addPart(cableNeutralBar, nbShaft, chromeMat, 0, 0.085, 0);
  for (const sx of [-NEUTRAL_BAR_HALF_WIDTH, NEUTRAL_BAR_HALF_WIDTH]) {
    const grip = new THREE.CylinderGeometry(0.016, 0.016, 0.13, 14);
    grip.rotateX(Math.PI / 2);
    addPart(cableNeutralBar, grip, rubberMat, sx, 0, 0);
    for (const sz of [-1, 1]) {
      addPart(
        cableNeutralBar,
        createSmoothRoundedBox(0.02, 0.11, 0.012, 0.003, 2),
        steelDarkMat,
        sx,
        0.042,
        sz * 0.032,
        sz * -0.7,
      );
    }
  }
  addPart(cableNeutralBar, new THREE.TorusGeometry(0.02, 0.005, 8, 16), chromeMat, 0, 0.115, 0);
  cableTower.add(cableNeutralBar);

  const cableCuff = new THREE.Group();
  addPart(cableCuff, new THREE.CylinderGeometry(0.06, 0.057, 0.075, 18, 1, true), cuffMat);
  addPart(cableCuff, new THREE.TorusGeometry(0.014, 0.004, 8, 16), chromeMat, 0, 0, 0.07);
  cableTower.add(cableCuff);

  const cableRope = new THREE.Group();
  addPart(cableRope, new THREE.CylinderGeometry(0.018, 0.018, 0.038, 14), chromeMat, 0, 0, 0);
  const cableRopeLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 12), ropeMat);
  const cableRopeRight = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 12), ropeMat);
  cableRopeLeft.castShadow = true;
  cableRopeRight.castShadow = true;
  const stopGeo = new THREE.CylinderGeometry(0.028, 0.022, 0.044, 16);
  const cableRopeStopL = new THREE.Mesh(stopGeo, rubberMat);
  const cableRopeStopR = new THREE.Mesh(stopGeo, rubberMat);
  cableRopeStopL.castShadow = true;
  cableRopeStopR.castShadow = true;
  cableTower.add(cableRope, cableRopeLeft, cableRopeRight, cableRopeStopL, cableRopeStopR);

  // Commercial single-arm D-handle stirrup (grip along local X, carabiner eyelet at +Z = +0.105)
  const cableDHandle = new THREE.Group();
  const dGripGeo = new THREE.CylinderGeometry(0.0145, 0.0145, 0.11, 14);
  dGripGeo.rotateZ(Math.PI / 2);
  addPart(cableDHandle, dGripGeo, rubberMat, 0, 0, 0);
  for (const sx of [-0.055, 0.055]) {
    const capGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.01, 12);
    capGeo.rotateZ(Math.PI / 2);
    addPart(cableDHandle, capGeo, chromeMat, sx, 0, 0);
    const strap = new THREE.CylinderGeometry(0.0045, 0.0045, 0.116, 8);
    strap.rotateX(Math.PI / 2);
    addPart(cableDHandle, strap, chromeMat, sx * 0.55, 0, 0.05, 0, sx > 0 ? -0.52 : 0.52, 0);
  }
  addPart(
    cableDHandle,
    new THREE.TorusGeometry(0.014, 0.004, 8, 16),
    chromeMat,
    0,
    0,
    0.105,
    0,
    Math.PI / 2,
  );
  cableTower.add(cableDHandle);

  const latThighPad = new THREE.Group();
  // Base tie bar anchoring thigh hold-down stanchion to tower base
  addPart(
    latThighPad,
    createSmoothRoundedBox(0.06, 0.042, 0.58, 0.007, 2),
    steelDarkMat,
    0,
    0.022,
    0.79,
  );
  addPart(
    latThighPad,
    createSmoothRoundedBox(0.052, 0.635, 0.052, 0.008, 2),
    steelMat,
    0,
    0.3175,
    0.52,
  );
  addPart(
    latThighPad,
    createSmoothRoundedBox(0.054, 0.048, 0.3, 0.008, 2),
    steelDarkMat,
    0,
    0.63,
    0.39,
  );
  const latAxle = new THREE.CylinderGeometry(0.015, 0.015, 0.48, 12);
  latAxle.rotateZ(Math.PI / 2);
  addPart(latThighPad, latAxle, chromeMat, 0, 0.63, 0.25);
  for (const sx of [-0.15, 0.15]) {
    const tRoller = new THREE.CylinderGeometry(0.052, 0.052, 0.18, 18);
    tRoller.rotateZ(Math.PI / 2);
    addPart(latThighPad, tRoller, padMat, sx, 0.63, 0.25);
    const tCap = new THREE.CylinderGeometry(0.053, 0.053, 0.012, 16);
    tCap.rotateZ(Math.PI / 2);
    addPart(latThighPad, tCap, stitchMat, sx * 1.62, 0.63, 0.25);
  }
  cableTower.add(latThighPad);

  const cableFootPlate = new THREE.Group();
  addPart(
    cableFootPlate,
    createSmoothRoundedBox(0.075, 0.052, 0.5, 0.008, 2),
    steelMat,
    0,
    0.04,
    0.82,
  );
  addPart(
    cableFootPlate,
    createSmoothRoundedBox(0.36, 0.046, 0.05, 0.007, 2),
    steelMat,
    0,
    0.08,
    0.59,
  );
  for (const sx of [-0.155, 0.155]) {
    // Angled +0.42 rad so rubber foot grip faces up & back (-Z) toward seated rower's feet
    addPart(
      cableFootPlate,
      createSmoothRoundedBox(0.145, 0.3, 0.026, 0.006, 2),
      steelDarkMat,
      sx,
      0.22,
      0.62,
      0.42,
    );
    addPart(
      cableFootPlate,
      createSmoothRoundedBox(0.115, 0.24, 0.008, 0.002, 1),
      rubberMat,
      sx,
      0.227,
      0.6045,
      0.42,
      0,
      0,
      false,
      true,
    );
  }
  cableTower.add(cableFootPlate);
  root.add(cableTower);

  // =========================================================================
  // 9. BEVELED RIBBED EXERCISE FLOOR MAT
  // =========================================================================
  const floorMat = new THREE.Mesh(createSmoothRoundedBox(0.84, 0.024, 1.94, 0.009, 2), matFloorMat);
  floorMat.position.set(0, 0.012, 0);
  floorMat.receiveShadow = true;
  floorMat.castShadow = true;
  for (const sz of [-0.85, 0.85]) {
    addPart(
      floorMat,
      new THREE.BoxGeometry(0.74, 0.004, 0.045),
      matTrimMat,
      0,
      0.013,
      sz,
      0,
      0,
      0,
      false,
      true,
    );
  }
  addPart(
    floorMat,
    new THREE.BoxGeometry(0.016, 0.003, 1.5),
    matTrimMat,
    0,
    0.013,
    0,
    0,
    0,
    0,
    false,
    true,
  );
  root.add(floorMat);

  // =========================================================================
  // 10. CHAMFERED HARDWOOD CALF RAISE BLOCK
  // =========================================================================
  const calfBlock = new THREE.Mesh(createSmoothRoundedBox(0.56, 0.132, 0.27, 0.014, 2), woodMat);
  calfBlock.position.set(0, 0.066, 0.06);
  calfBlock.castShadow = true;
  calfBlock.receiveShadow = true;
  addPart(
    calfBlock,
    createSmoothRoundedBox(0.52, 0.016, 0.23, 0.005, 2),
    rubberMat,
    0,
    0.072,
    0,
    0,
    0,
    0,
    false,
    true,
  );
  addPart(
    calfBlock,
    createSmoothRoundedBox(0.5, 0.014, 0.016, 0.004, 2),
    stitchMat,
    0,
    0.056,
    0.132,
    0,
    0,
    0,
    false,
    false,
  );
  root.add(calfBlock);

  // =========================================================================
  // 11. 45° LINEAR CARRIAGE LEG PRESS MACHINE
  // =========================================================================
  const legPress = new THREE.Group();
  addPart(
    legPress,
    createSmoothRoundedBox(0.8, 0.065, 1.74, 0.012, 2),
    steelDarkMat,
    0,
    0.034,
    0.14,
  );
  for (const sx of [-0.3, 0.3]) {
    addPart(
      legPress,
      createSmoothRoundedBox(0.062, 1.12, 0.062, 0.01, 2),
      steelMat,
      sx,
      0.59,
      0.96,
    );
  }
  // Rear backrest support posts aligned to backrest width (x = ±0.16)
  for (const bx of [-0.16, 0.16]) {
    addPart(
      legPress,
      createSmoothRoundedBox(0.054, 0.46, 0.054, 0.008, 2),
      steelMat,
      bx,
      0.28,
      -0.5,
      -0.14,
    );
  }
  addPart(
    legPress,
    createSmoothRoundedBox(0.38, 0.044, 0.048, 0.008, 2),
    steelDarkMat,
    0,
    0.3,
    -0.5,
  );
  addPart(
    legPress,
    createSmoothRoundedBox(0.7, 0.064, 0.072, 0.01, 2),
    steelDarkMat,
    0,
    1.17,
    0.96,
  );
  const lpBack = buildUpholsteredPad(0.42, 0.08, 0.78, padMat, padBolsterMat, stitchMat);
  lpBack.position.set(0, 0.42, -0.36);
  lpBack.rotation.x = 0.72;
  legPress.add(lpBack);
  // Grounded seat support post connecting seat pad cleanly to base
  addPart(legPress, createSmoothRoundedBox(0.1, 0.14, 0.18, 0.01, 2), steelMat, 0, 0.115, 0.04);
  const lpSeat = buildUpholsteredPad(0.42, 0.08, 0.32, padMat, padBolsterMat, stitchMat);
  lpSeat.position.set(0, 0.2, 0.04);
  legPress.add(lpSeat);
  for (const sx of [-0.28, 0.28]) {
    const grip = new THREE.CylinderGeometry(0.017, 0.017, 0.24, 14);
    grip.rotateX(Math.PI / 2);
    addPart(legPress, grip, rubberMat, sx, 0.33, 0.04);
    addPart(
      legPress,
      createSmoothRoundedBox(0.035, 0.24, 0.035, 0.006, 2),
      stitchMat,
      sx,
      0.2,
      0.04,
    );
  }
  // Twin 45° chrome guide rails rising up & forward (+Z) from base cleanly to front uprights (z = 0.96)
  for (const sx of [-0.3, 0.3]) {
    addPart(
      legPress,
      new THREE.CylinderGeometry(0.022, 0.022, 1.56, 16),
      chromeMat,
      sx,
      0.595,
      0.412,
      0.78,
    );
    addPart(
      legPress,
      createSmoothRoundedBox(0.068, 0.072, 0.072, 0.009, 2),
      steelMat,
      sx,
      0.07,
      -0.14,
    );
  }
  const legPressSled = new THREE.Group();
  // Footplate & aligned tread strips rotated -0.78 rad so tread faces down & -Z toward athlete's feet
  const lpPlateGroup = new THREE.Group();
  lpPlateGroup.rotation.x = -0.78;
  addPart(lpPlateGroup, createSmoothRoundedBox(0.64, 0.46, 0.065, 0.014, 2), plateDarkMat, 0, 0, 0);
  for (let i = -2; i <= 2; i++) {
    addPart(
      lpPlateGroup,
      new THREE.BoxGeometry(0.56, 0.016, 0.01),
      steelMat,
      0,
      i * 0.075,
      -0.034,
      0,
      0,
      0,
      false,
      true,
    );
  }
  legPressSled.add(lpPlateGroup);
  // Steel carriage crossbar + twin rail bushings riding on the 45° chrome rails
  addPart(
    legPressSled,
    createSmoothRoundedBox(0.64, 0.056, 0.056, 0.008, 2),
    steelDarkMat,
    0,
    -0.042,
    0.042,
    -0.78,
  );
  for (const sx of [-0.3, 0.3]) {
    const side = sx > 0 ? 1 : -1;
    addPart(
      legPressSled,
      createSmoothRoundedBox(0.064, 0.34, 0.064, 0.009, 2),
      steelDarkMat,
      sx,
      -0.042,
      0.042,
      0.78,
    );
    const horn = new THREE.CylinderGeometry(0.022, 0.022, 0.22, 14);
    horn.rotateZ(Math.PI / 2);
    addPart(legPressSled, horn, chromeMat, side * 0.38, -0.042, 0.042);
    const lpPlate = buildBumperPlate(0.165, 0.048, plateCoralMat, chromeMat);
    lpPlate.position.set(side * 0.4, -0.042, 0.042);
    legPressSled.add(lpPlate);
  }
  legPressSled.position.set(0, 0.8, 0.54);
  legPress.add(legPressSled);
  root.add(legPress);

  // =========================================================================
  // 12. COMMERCIAL TREADMILL
  // =========================================================================
  const treadmill = new THREE.Group();
  addPart(
    treadmill,
    createSmoothRoundedBox(0.78, 0.11, 1.62, 0.018, 2),
    plateDarkMat,
    0,
    0.056,
    0.02,
  );
  for (const sx of [-0.355, 0.355]) {
    addPart(treadmill, createSmoothRoundedBox(0.07, 0.03, 1.54, 0.008, 2), steelMat, sx, 0.118, 0);
  }
  addPart(
    treadmill,
    createSmoothRoundedBox(0.78, 0.16, 0.3, 0.024, 3),
    steelDarkMat,
    0,
    0.095,
    0.72,
  );
  addPart(treadmill, createSmoothRoundedBox(0.54, 0.022, 0.03, 0.005, 2), stitchMat, 0, 0.162, 0.6);
  const treadmillStripes: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(createSmoothRoundedBox(0.58, 0.01, 0.042, 0.003, 1), plateCoralMat);
    s.position.set(0, 0.114, -0.58 + i * 0.35);
    treadmill.add(s);
    treadmillStripes.push(s);
  }
  for (const sx of [-0.35, 0.35]) {
    addPart(
      treadmill,
      createSmoothRoundedBox(0.058, 0.94, 0.072, 0.012, 2),
      steelMat,
      sx,
      0.51,
      0.68,
      -0.14,
    );
    addPart(
      treadmill,
      createSmoothRoundedBox(0.042, 0.042, 0.38, 0.01, 2),
      rubberMat,
      sx,
      0.86,
      0.46,
      0.16,
    );
  }
  addPart(
    treadmill,
    createSmoothRoundedBox(0.76, 0.13, 0.25, 0.022, 3),
    steelDarkMat,
    0,
    0.97,
    0.62,
    0.38,
  );
  addPart(
    treadmill,
    createSmoothRoundedBox(0.42, 0.014, 0.14, 0.004, 2),
    screenGlowMat,
    0,
    1.032,
    0.6,
    0.38,
    0,
    0,
    false,
    false,
  );
  const tmBar = new THREE.CylinderGeometry(0.016, 0.016, 0.44, 14);
  tmBar.rotateZ(Math.PI / 2);
  addPart(treadmill, tmBar, chromeMat, 0, 0.9, 0.49);
  root.add(treadmill);

  // =========================================================================
  // 13. COMMERCIAL SPIN BIKE
  // =========================================================================
  const bike = new THREE.Group();
  addPart(bike, createSmoothRoundedBox(0.12, 0.052, 1.22, 0.01, 2), steelDarkMat, 0, 0.028, 0.04);
  for (const lz of [-0.54, 0.62]) {
    addPart(bike, createSmoothRoundedBox(0.5, 0.048, 0.068, 0.009, 2), steelMat, 0, 0.026, lz);
    for (const fx of [-0.23, 0.23]) {
      addPart(bike, createSmoothRoundedBox(0.06, 0.054, 0.082, 0.009, 2), rubberMat, fx, 0.027, lz);
    }
  }
  addPart(bike, createSmoothRoundedBox(0.066, 0.54, 0.072, 0.01, 2), steelMat, 0, 0.3, 0.22, -0.78);
  addPart(bike, createSmoothRoundedBox(0.074, 0.14, 0.44, 0.014, 2), steelDarkMat, 0, 0.31, 0.24);
  const bb = new THREE.CylinderGeometry(0.062, 0.062, 0.13, 18);
  bb.rotateZ(Math.PI / 2);
  addPart(bike, bb, steelMat, 0, 0.32, 0.06);

  const bikeCranks = new THREE.Group();
  bikeCranks.position.set(0, 0.32, 0.06);
  const crankAxle = new THREE.CylinderGeometry(0.018, 0.018, 0.18, 14);
  crankAxle.rotateZ(Math.PI / 2);
  addPart(bikeCranks, crankAxle, chromeMat);
  addPart(
    bikeCranks,
    createSmoothRoundedBox(0.018, 0.032, 0.19, 0.005, 2),
    chromeMat,
    0.088,
    0,
    0.085,
  );
  const bikePedalL = new THREE.Group();
  bikePedalL.position.set(0.14, 0, 0.17);
  const spL = new THREE.CylinderGeometry(0.009, 0.009, 0.095, 10);
  spL.rotateZ(Math.PI / 2);
  addPart(bikePedalL, spL, chromeMat, -0.025, 0, 0);
  addPart(
    bikePedalL,
    createSmoothRoundedBox(0.085, 0.02, 0.11, 0.005, 2),
    rubberMat,
    0,
    -0.008,
    0.015,
  );
  bikeCranks.add(bikePedalL);
  addPart(
    bikeCranks,
    createSmoothRoundedBox(0.018, 0.032, 0.19, 0.005, 2),
    chromeMat,
    -0.088,
    0,
    -0.085,
  );
  const bikePedalR = new THREE.Group();
  bikePedalR.position.set(-0.14, 0, -0.17);
  const spR = new THREE.CylinderGeometry(0.009, 0.009, 0.095, 10);
  spR.rotateZ(Math.PI / 2);
  addPart(bikePedalR, spR, chromeMat, 0.025, 0, 0);
  addPart(
    bikePedalR,
    createSmoothRoundedBox(0.085, 0.02, 0.11, 0.005, 2),
    rubberMat,
    0,
    -0.008,
    0.015,
  );
  bikeCranks.add(bikePedalR);
  bike.add(bikeCranks);

  const wheelGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.068, 24);
  wheelGeo.rotateZ(Math.PI / 2);
  const bikeWheel = new THREE.Mesh(wheelGeo, plateCoralMat);
  bikeWheel.position.set(0, 0.34, 0.44);
  bikeWheel.castShadow = true;
  const hubDisc = new THREE.CylinderGeometry(0.175, 0.175, 0.074, 24);
  hubDisc.rotateZ(Math.PI / 2);
  addPart(bikeWheel, hubDisc, plateDarkMat, 0, 0, 0, 0, 0, 0, false, false);
  for (let i = 0; i < 4; i++) {
    addPart(
      bikeWheel,
      createSmoothRoundedBox(0.08, 0.38, 0.03, 0.005, 2),
      chromeMat,
      0,
      0,
      0,
      (i * Math.PI) / 4,
      0,
      0,
      false,
      false,
    );
  }
  bike.add(bikeWheel);
  addPart(bike, createSmoothRoundedBox(0.1, 0.065, 0.12, 0.01, 2), steelDarkMat, 0, 0.59, 0.42);
  addPart(bike, new THREE.CylinderGeometry(0.026, 0.022, 0.032, 16), stitchMat, 0, 0.64, 0.42);
  addPart(
    bike,
    createSmoothRoundedBox(0.062, 0.46, 0.062, 0.009, 2),
    steelMat,
    0,
    0.26,
    -0.24,
    0.14,
  );
  addPart(
    bike,
    createSmoothRoundedBox(0.04, 0.32, 0.04, 0.006, 2),
    chromeMat,
    0,
    0.58,
    -0.28,
    0.14,
  );
  const saddleGeo = loftSmoothProfile(
    [
      { y: -0.028, rx: 0.072, rz: 0.125 },
      { y: 0.015, rx: 0.095, rz: 0.138, oz: -0.01 },
      { y: 0.034, rx: 0.064, rz: 0.112, oz: 0.01 },
    ],
    16,
  );
  addPart(bike, saddleGeo, padMat, 0, 0.755, -0.27);
  addPart(bike, createSmoothRoundedBox(0.06, 0.52, 0.06, 0.009, 2), steelMat, 0, 0.54, 0.45, -0.18);
  addPart(
    bike,
    createSmoothRoundedBox(0.042, 0.28, 0.042, 0.006, 2),
    chromeMat,
    0,
    0.86,
    0.39,
    -0.18,
  );
  const bkBars = new THREE.CylinderGeometry(0.019, 0.019, 0.48, 16);
  bkBars.rotateZ(Math.PI / 2);
  addPart(bike, bkBars, rubberMat, 0, 1.0, 0.36);
  for (const bx of [-0.23, 0.23]) {
    const horn = new THREE.CylinderGeometry(0.018, 0.018, 0.14, 14);
    horn.rotateX(Math.PI / 2 - 0.35);
    addPart(bike, horn, rubberMat, bx, 1.03, 0.42);
  }
  addPart(
    bike,
    createSmoothRoundedBox(0.14, 0.08, 0.04, 0.008, 2),
    steelDarkMat,
    0,
    1.04,
    0.39,
    -0.45,
  );
  addPart(
    bike,
    createSmoothRoundedBox(0.1, 0.052, 0.01, 0.002, 1),
    screenGlowMat,
    0,
    1.042,
    0.368,
    -0.45,
    0,
    0,
    false,
    false,
  );
  root.add(bike);

  // =========================================================================
  // 14. CONCEPT-STYLE ROWING ERGOMETER
  // =========================================================================
  const rower = new THREE.Group();
  addPart(rower, createSmoothRoundedBox(0.12, 0.072, 1.66, 0.012, 2), chromeMat, 0, 0.28, -0.04);
  addPart(rower, createSmoothRoundedBox(0.09, 0.022, 1.64, 0.005, 2), steelDarkMat, 0, 0.32, -0.04);
  addPart(
    rower,
    createSmoothRoundedBox(0.44, 0.048, 0.07, 0.009, 2),
    steelDarkMat,
    0,
    0.026,
    -0.78,
  );
  for (const sx of [-0.15, 0.15]) {
    addPart(
      rower,
      createSmoothRoundedBox(0.048, 0.26, 0.055, 0.007, 2),
      steelMat,
      sx,
      0.15,
      -0.78,
      0,
      0,
      sx > 0 ? 0.38 : -0.38,
    );
  }
  addPart(rower, createSmoothRoundedBox(0.48, 0.05, 0.08, 0.009, 2), steelDarkMat, 0, 0.026, 0.72);
  for (const sx of [-0.17, 0.17]) {
    addPart(
      rower,
      createSmoothRoundedBox(0.052, 0.38, 0.06, 0.008, 2),
      steelMat,
      sx,
      0.21,
      0.72,
      0,
      0,
      sx > 0 ? 0.28 : -0.28,
    );
  }
  const rwCage = new THREE.CylinderGeometry(0.245, 0.245, 0.135, 24);
  rwCage.rotateZ(Math.PI / 2);
  addPart(rower, rwCage, plateDarkMat, 0, 0.44, 0.84);
  const rwRim = new THREE.CylinderGeometry(0.215, 0.215, 0.145, 24);
  rwRim.rotateZ(Math.PI / 2);
  addPart(rower, rwRim, plateCoralMat, 0, 0.44, 0.84, 0, 0, 0, false, true);
  for (let i = 0; i < 6; i++) {
    addPart(
      rower,
      new THREE.BoxGeometry(0.154, 0.38, 0.022),
      steelDarkMat,
      0,
      0.44,
      0.84,
      (i * Math.PI) / 6,
      0,
      0,
      false,
      false,
    );
  }
  addPart(
    rower,
    createSmoothRoundedBox(0.036, 0.32, 0.036, 0.006, 2),
    steelMat,
    0.06,
    0.64,
    0.7,
    0.35,
  );
  addPart(
    rower,
    createSmoothRoundedBox(0.14, 0.11, 0.034, 0.007, 2),
    steelDarkMat,
    0.06,
    0.78,
    0.62,
    -0.32,
  );
  addPart(
    rower,
    createSmoothRoundedBox(0.105, 0.075, 0.01, 0.002, 1),
    screenGlowMat,
    0.06,
    0.78,
    0.6,
    -0.32,
    0,
    0,
    false,
    false,
  );
  // Foot stretcher crossbar & twin angled foot plates (+0.65 rad facing up & -Z toward athlete)
  addPart(rower, createSmoothRoundedBox(0.32, 0.036, 0.036, 0.006, 2), steelMat, 0, 0.28, 0.59);
  for (const fx of [-0.14, 0.14]) {
    addPart(
      rower,
      createSmoothRoundedBox(0.1, 0.22, 0.028, 0.006, 2),
      steelDarkMat,
      fx,
      0.3,
      0.58,
      0.65,
    );
    addPart(
      rower,
      createSmoothRoundedBox(0.11, 0.032, 0.036, 0.005, 2),
      stitchMat,
      fx,
      0.324,
      0.581,
      0.65,
    );
  }
  const rowerSeat = new THREE.Mesh(createSmoothRoundedBox(0.28, 0.056, 0.24, 0.014, 2), padMat);
  rowerSeat.position.set(0, 0.355, -0.2);
  rowerSeat.castShadow = true;
  addPart(
    rowerSeat,
    createSmoothRoundedBox(0.15, 0.036, 0.18, 0.006, 2),
    steelDarkMat,
    0,
    -0.038,
    0,
  );
  rower.add(rowerSeat);

  const rowerHandle = new THREE.Group();
  const rwBar = new THREE.CylinderGeometry(0.017, 0.017, 0.44, 16);
  rwBar.rotateZ(Math.PI / 2);
  addPart(rowerHandle, rwBar, rubberMat);
  for (const sx of [-0.225, 0.225]) {
    const cap = new THREE.CylinderGeometry(0.021, 0.021, 0.016, 14);
    cap.rotateZ(Math.PI / 2);
    addPart(rowerHandle, cap, stitchMat, sx, 0, 0);
  }
  addPart(
    rowerHandle,
    createSmoothRoundedBox(0.044, 0.03, 0.044, 0.006, 2),
    chromeMat,
    0,
    0,
    0.018,
  );
  rower.add(rowerHandle);

  const rwChainGeo = new THREE.BufferGeometry();
  setLinePts({ geometry: rwChainGeo } as THREE.Line, [
    new THREE.Vector3(0, 0.56, 0.72),
    new THREE.Vector3(0, 0.65, 0.2),
  ]);
  const rowerChain = new THREE.Line(
    rwChainGeo,
    new THREE.LineBasicMaterial({ color: isDarkTheme ? '#E8E1D3' : '#CFD6E2' }),
  );
  rower.add(rowerChain);
  root.add(rower);

  // =========================================================================
  // 15. SPEED JUMP ROPE
  // =========================================================================
  const makeJumpRopeHandle = () => {
    const g = new THREE.Group();
    const grip = new THREE.CylinderGeometry(0.015, 0.013, 0.145, 14);
    grip.rotateZ(Math.PI / 2);
    addPart(g, grip, rubberMat);
    const collar = new THREE.CylinderGeometry(0.017, 0.017, 0.024, 14);
    collar.rotateZ(Math.PI / 2);
    addPart(g, collar, stitchMat, 0.072, 0, 0);
    const tip = new THREE.CylinderGeometry(0.008, 0.012, 0.022, 12);
    tip.rotateZ(Math.PI / 2);
    addPart(g, tip, chromeMat, 0.09, 0, 0);
    root.add(g);
    return g;
  };
  const jumpRopeHandleL = makeJumpRopeHandle();
  const jumpRopeHandleR = makeJumpRopeHandle();
  const ropeGeo = new THREE.BufferGeometry();
  setLinePts({ geometry: ropeGeo } as THREE.Line, [
    new THREE.Vector3(-0.3, 0.9, 0.1),
    new THREE.Vector3(0, 0.02, 0.4),
    new THREE.Vector3(0.3, 0.9, 0.1),
  ]);
  const jumpRopeLine = new THREE.Line(ropeGeo, new THREE.LineBasicMaterial({ color: '#EF5E42' }));
  root.add(jumpRopeLine);

  // =========================================================================
  // 16. LAZY ON-DEMAND COMMERCIAL MACHINE & PROP CACHE (29 Specialized Stations!)
  // =========================================================================
  const lazyCache: Partial<LazyStations> = {};

  const use = <K extends LazyStationKey>(key: K): LazyStations[K] => {
    const existing = lazyCache[key];
    const station: LazyStations[K] = existing ?? createLazyStation(key, mats);
    if (!existing) {
      (lazyCache as Record<LazyStationKey, LazyStations[LazyStationKey]>)[key] = station;
      root.add(station.root);
    }
    station.root.visible = true;
    station.root.position.set(0, 0, 0);
    station.root.rotation.set(0, 0, 0);
    return station;
  };

  const ensureAllBuilt = () => {
    for (const key of ALL_LAZY_KEYS) {
      if (!lazyCache[key]) {
        const st = createLazyStation(key, mats);
        st.root.visible = false;
        (lazyCache as Record<LazyStationKey, LazyStations[LazyStationKey]>)[key] = st;
        root.add(st.root);
      }
    }
  };

  const hideAll = () => {
    flatBench.visible = false;
    flatBench.position.set(0, 0, 0);
    flatBench.rotation.set(0, 0, 0);
    flatBench.scale.set(1, 1, 1);
    setFlatBenchElevated(false);
    inclineBench.visible = false;
    inclineBench.position.set(0, 0, 0);
    inclineBench.rotation.set(0, 0, 0);
    inclineBench.scale.set(1, 1, 1);
    setInclineBenchAngle('incline');
    benchRack.visible = false;
    benchRack.position.set(0, 0, 0);
    benchRack.rotation.set(0, 0, 0);
    legCurlStation.visible = false;
    legCurlStation.position.set(0, 0, 0);
    legCurlStation.rotation.set(0, 0, 0);
    legCurlArm.position.set(0, 0.54, -0.44);
    legCurlArm.rotation.set(0, 0, 0);
    barbell.visible = false;
    barbell.position.set(0, 0, 0);
    barbell.rotation.set(0, 0, 0);
    barbell.scale.set(1, 1, 1);
    dumbbellL.visible = false;
    dumbbellL.position.set(0, 0, 0);
    dumbbellL.rotation.set(0, 0, 0);
    dumbbellL.scale.set(1, 1, 1);
    dumbbellR.visible = false;
    dumbbellR.position.set(0, 0, 0);
    dumbbellR.rotation.set(0, 0, 0);
    dumbbellR.scale.set(1, 1, 1);
    kettlebell.visible = false;
    kettlebell.position.set(0, 0, 0);
    kettlebell.rotation.set(0, 0, 0);
    kettlebell.scale.set(1, 1, 1);
    pullupRig.visible = false;
    pullupRig.position.set(0, 0, 0);
    pullupRig.rotation.set(0, 0, 0);
    dipBars.visible = false;
    dipBars.position.set(0, 0, 0);
    dipBars.rotation.set(0, 0, 0);
    cableTower.visible = false;
    cableTower.position.set(0, 0, 0);
    cableTower.rotation.set(0, 0, 0);
    cableStack.position.set(0, 0.36, 1.08);
    cableStack.rotation.set(0, 0, 0);
    cableHandle.visible = false;
    cableHandle.position.set(0, 0, 0);
    cableHandle.rotation.set(0, 0, 0);
    cableHandle.scale.set(1, 1, 1);
    cableDHandle.visible = false;
    cableDHandle.position.set(0, 0, 0);
    cableDHandle.rotation.set(0, 0, 0);
    cableDHandle.scale.set(1, 1, 1);
    cableVGrip.visible = false;
    cableVGrip.position.set(0, 0, 0);
    cableVGrip.rotation.set(0, 0, 0);
    cableVGrip.scale.set(1, 1, 1);
    cableNeutralBar.visible = false;
    cableCuff.visible = false;
    cableRope.visible = false;
    cableRope.position.set(0, 0, 0);
    cableRope.rotation.set(0, 0, 0);
    cableRopeLeft.visible = false;
    cableRopeLeft.position.set(0, 0, 0);
    cableRopeLeft.rotation.set(0, 0, 0);
    cableRopeLeft.scale.set(1, 1, 1);
    cableRopeRight.visible = false;
    cableRopeRight.position.set(0, 0, 0);
    cableRopeRight.rotation.set(0, 0, 0);
    cableRopeRight.scale.set(1, 1, 1);
    cableRopeStopL.visible = false;
    cableRopeStopL.position.set(0, 0, 0);
    cableRopeStopL.rotation.set(0, 0, 0);
    cableRopeStopR.visible = false;
    cableRopeStopR.position.set(0, 0, 0);
    cableRopeStopR.rotation.set(0, 0, 0);
    latThighPad.visible = false;
    latThighPad.position.set(0, 0, 0);
    latThighPad.rotation.set(0, 0, 0);
    cableFootPlate.visible = false;
    cableFootPlate.position.set(0, 0, 0);
    cableFootPlate.rotation.set(0, 0, 0);
    for (const s of cableStrands) {
      s.visible = false;
      s.position.set(0, 0, 0);
      s.rotation.set(0, 0, 0);
      s.scale.set(1, 1, 1);
    }
    floorMat.visible = false;
    floorMat.position.set(0, 0.012, 0);
    floorMat.rotation.set(0, 0, 0);
    calfBlock.visible = false;
    calfBlock.position.set(0, 0.066, 0.06);
    calfBlock.rotation.set(0, 0, 0);
    legPress.visible = false;
    legPress.position.set(0, 0, 0);
    legPress.rotation.set(0, 0, 0);
    legPressSled.position.set(0, 0.8, 0.54);
    legPressSled.rotation.set(0, 0, 0);
    treadmill.visible = false;
    treadmill.position.set(0, 0, 0);
    treadmill.rotation.set(0, 0, 0);
    for (let i = 0; i < treadmillStripes.length; i++) {
      treadmillStripes[i].position.set(0, 0.114, -0.58 + i * 0.35);
    }
    bike.visible = false;
    bike.position.set(0, 0, 0);
    bike.rotation.set(0, 0, 0);
    bikeWheel.rotation.set(0, 0, 0);
    bikeCranks.rotation.set(0, 0, 0);
    bikePedalL.rotation.set(0, 0, 0);
    bikePedalR.rotation.set(0, 0, 0);
    rower.visible = false;
    rower.position.set(0, 0, 0);
    rower.rotation.set(0, 0, 0);
    rowerSeat.position.set(0, 0.355, -0.2);
    rowerSeat.rotation.set(0, 0, 0);
    rowerHandle.position.set(0, 0, 0);
    rowerHandle.rotation.set(0, 0, 0);
    jumpRopeLine.visible = false;
    jumpRopeHandleL.visible = false;
    jumpRopeHandleL.position.set(0, 0, 0);
    jumpRopeHandleL.rotation.set(0, 0, 0);
    jumpRopeHandleR.visible = false;
    jumpRopeHandleR.position.set(0, 0, 0);
    jumpRopeHandleR.rotation.set(0, 0, 0);

    for (const key of ALL_LAZY_KEYS) {
      const st = lazyCache[key];
      if (st) {
        st.root.visible = false;
        st.root.position.set(0, 0, 0);
        st.root.rotation.set(0, 0, 0);
        st.root.scale.set(1, 1, 1);
      }
    }
    if (lazyCache.preacherBench) {
      lazyCache.preacherBench.curlMachine.visible = false;
    }
    if (lazyCache.smithRack) {
      lazyCache.smithRack.bar.visible = true;
      lazyCache.smithRack.bar.position.set(0, 1.2, 0.04);
      lazyCache.smithRack.bar.rotation.set(0, 0, 0);
      lazyCache.smithRack.plates.visible = true;
      lazyCache.smithRack.safetyPins.visible = false;
      lazyCache.smithRack.safetyPins.position.set(0, 0, 0);
    }
    if (lazyCache.pecDeck) {
      lazyCache.pecDeck.armL.rotation.set(0, 0, 0);
      lazyCache.pecDeck.armR.rotation.set(0, 0, 0);
    }
    if (lazyCache.legExtMachine) {
      lazyCache.legExtMachine.arm.rotation.set(0, 0, 0);
      lazyCache.legExtMachine.lapPad.visible = false;
      lazyCache.legExtMachine.backrest.position.set(0, 0.84, -0.26);
      lazyCache.legExtMachine.backrest.rotation.x = 1.34;
    }
    if (lazyCache.hackSquat) {
      lazyCache.hackSquat.sled.position.set(0, 0.88, -0.14);
      lazyCache.hackSquat.sled.rotation.set(0, 0, 0);
    }
    if (lazyCache.hipMachine) {
      lazyCache.hipMachine.armL.rotation.set(0, 0, 0);
      lazyCache.hipMachine.armR.rotation.set(0, 0, 0);
    }
    if (lazyCache.cableCrossover) {
      lazyCache.cableCrossover.pulleyL.position.set(1.04, 1.72, -0.06);
      lazyCache.cableCrossover.pulleyR.position.set(-1.04, 1.72, -0.06);
      lazyCache.cableCrossover.handleL.position.set(0, 0, 0);
      lazyCache.cableCrossover.handleL.rotation.set(0, 0, 0);
      lazyCache.cableCrossover.handleR.position.set(0, 0, 0);
      lazyCache.cableCrossover.handleR.rotation.set(0, 0, 0);
      lazyCache.cableCrossover.handleL.visible = true;
      lazyCache.cableCrossover.handleR.visible = true;
      lazyCache.cableCrossover.strandL.visible = false;
      lazyCache.cableCrossover.strandR.visible = false;
    }
    if (lazyCache.seatedMachine) {
      lazyCache.seatedMachine.backPad.visible = true;
      lazyCache.seatedMachine.chestPad.visible = false;
      lazyCache.seatedMachine.rowBoom.visible = false;
      lazyCache.seatedMachine.armL.position.set(0.3, 0.98, 0.08);
      lazyCache.seatedMachine.armL.rotation.set(0, 0, 0);
      lazyCache.seatedMachine.armR.position.set(-0.3, 0.98, 0.08);
      lazyCache.seatedMachine.armR.rotation.set(0, 0, 0);
      lazyCache.seatedMachine.strutL.visible = false;
      lazyCache.seatedMachine.strutR.visible = false;
    }
    if (lazyCache.seatedCalf) {
      lazyCache.seatedCalf.arm.rotation.set(0, 0, 0);
    }
    if (lazyCache.assaultBike) {
      lazyCache.assaultBike.fan.rotation.set(0, 0, 0);
      lazyCache.assaultBike.cranks.rotation.set(0, 0, 0);
      lazyCache.assaultBike.pedalL.rotation.set(0, 0, 0);
      lazyCache.assaultBike.pedalR.rotation.set(0, 0, 0);
      lazyCache.assaultBike.armL.rotation.set(0, 0, 0);
      lazyCache.assaultBike.armR.rotation.set(0, 0, 0);
      lazyCache.assaultBike.footPegs.visible = false;
    }
    if (lazyCache.skiErg) {
      lazyCache.skiErg.handleL.position.set(0, 0, 0);
      lazyCache.skiErg.handleL.rotation.set(0, 0, 0);
      lazyCache.skiErg.handleR.position.set(0, 0, 0);
      lazyCache.skiErg.handleR.rotation.set(0, 0, 0);
      lazyCache.skiErg.strandL.visible = false;
      lazyCache.skiErg.strandR.visible = false;
    }
    if (lazyCache.landmine) {
      lazyCache.landmine.bar.position.copy(lazyCache.landmine.basePos);
      lazyCache.landmine.bar.rotation.set(0, 0, 0);
      lazyCache.landmine.bar.scale.set(1, 1, 1);
      lazyCache.landmine.tBarHandle.visible = false;
      lazyCache.landmine.yoke.visible = false;
    }
    if (lazyCache.resistanceBand) {
      for (const seg of lazyCache.resistanceBand.segments) {
        seg.visible = false;
        seg.position.set(0, 0, 0);
        seg.rotation.set(0, 0, 0);
        seg.scale.set(1, 1, 1);
      }
    }
    if (lazyCache.abWheel) {
      lazyCache.abWheel.wheel.rotation.set(0, 0, 0);
    }
    if (lazyCache.gymRings) {
      lazyCache.gymRings.ringL.visible = lazyCache.gymRings.ringR.visible = true;
      lazyCache.gymRings.ringL.position.set(0, 0, 0);
      lazyCache.gymRings.ringL.rotation.set(0, 0, 0);
      lazyCache.gymRings.ringL.scale.set(1, 1, 1);
      lazyCache.gymRings.ringR.position.set(0, 0, 0);
      lazyCache.gymRings.ringR.rotation.set(0, 0, 0);
      lazyCache.gymRings.ringR.scale.set(1, 1, 1);
      lazyCache.gymRings.strapL.visible = false;
      lazyCache.gymRings.strapR.visible = false;
    }
    if (lazyCache.battleRopes) {
      for (const seg of lazyCache.battleRopes.ropeL) seg.visible = false;
      for (const seg of lazyCache.battleRopes.ropeR) seg.visible = false;
    }
    if (lazyCache.turfTrack) {
      lazyCache.turfTrack.lane.visible = true;
      lazyCache.turfTrack.grid.visible = false;
      for (let i = 0; i < lazyCache.turfTrack.stripes.length; i++) {
        lazyCache.turfTrack.stripes[i].position.set(0, 0.0035, -1.575 + i * 0.45);
        lazyCache.turfTrack.stripes[i].rotation.z = 0;
      }
    }
    if (lazyCache.dotMat) {
      for (const dot of lazyCache.dotMat.dots) dot.visible = true;
    }
    if (lazyCache.agilityCones) {
      for (const cone of lazyCache.agilityCones.cones) {
        cone.visible = false;
        cone.position.set(0, 0, 0);
        cone.rotation.set(0, 0, 0);
      }
    }
    if (lazyCache.miniHurdles) {
      for (const hurdle of lazyCache.miniHurdles.hurdles) {
        hurdle.visible = false;
        hurdle.position.set(0, 0, 0);
        hurdle.rotation.set(0, 0, 0);
      }
    }
    if (lazyCache.pilatesRing) {
      lazyCache.pilatesRing.ring.scale.set(1, 1, 1);
      lazyCache.pilatesRing.root.quaternion.identity();
    }
    if (lazyCache.floorSliders) {
      lazyCache.floorSliders.discL.visible = true;
      lazyCache.floorSliders.discR.visible = true;
      lazyCache.floorSliders.discL.position.set(0, 0, 0);
      lazyCache.floorSliders.discR.position.set(0, 0, 0);
    }
    if (lazyCache.yogaStrap) {
      for (const seg of lazyCache.yogaStrap.segments) {
        seg.visible = false;
        seg.position.set(0, 0, 0);
        seg.rotation.set(0, 0, 0);
        seg.scale.set(1, 1, 1);
      }
    }
    if (lazyCache.suspensionFootStraps) {
      lazyCache.suspensionFootStraps.strapL.visible = false;
      lazyCache.suspensionFootStraps.strapR.visible = false;
      lazyCache.suspensionFootStraps.cradleL.visible = true;
      lazyCache.suspensionFootStraps.cradleR.visible = true;
      lazyCache.suspensionFootStraps.cradleL.position.set(0, 0, 0);
      lazyCache.suspensionFootStraps.cradleR.position.set(0, 0, 0);
    }
  };
  hideAll();

  return {
    root,
    built: lazyCache,
    hideAll,
    use,
    ensureAllBuilt,
    flatBench,
    setFlatBenchElevated,
    inclineBench,
    setInclineBenchAngle,
    benchRack,
    legCurlStation,
    legCurlArm,
    barbell,
    dumbbellL,
    dumbbellR,
    kettlebell,
    pullupRig,
    dipBars,
    cableTower,
    cableStack,
    cableStrands,
    cableHandle,
    cableDHandle,
    cableVGrip,
    cableNeutralBar,
    cableCuff,
    cableRope,
    cableRopeLeft,
    cableRopeRight,
    cableRopeStopL,
    cableRopeStopR,
    latThighPad,
    cableFootPlate,
    floorMat,
    calfBlock,
    legPress,
    legPressSled,
    treadmill,
    treadmillStripes,
    bike,
    bikeWheel,
    bikeCranks,
    bikePedalL,
    bikePedalR,
    rower,
    rowerSeat,
    rowerHandle,
    rowerChain,
    jumpRopeLine,
    jumpRopeHandleL,
    jumpRopeHandleR,
  };
}
