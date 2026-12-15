/* ============================================================================
 * TASKS — LIVING BOTANICAL CONSERVATORY: 24-SPECIES CATALOG & CULTIVARS
 * Pure TypeScript module (no DB, no React).
 * ============================================================================ */

export type PlantWing = 'tree' | 'flower' | 'tropical' | 'sculptural';

export type VesselShape = 'classic' | 'dish' | 'fluted';

export type PotTone = 'terracotta' | 'sandstone' | 'slate' | 'sage' | 'ochre' | 'cobalt';

export type CultivarTier = 'classic' | 'golden' | 'moonlit' | 'royal';

export type PlantSpeciesId =
  // Wing A — Tree (8)
  | 'maple'
  | 'sakura'
  | 'pine'
  | 'bonsai'
  | 'citrus'
  | 'olive'
  | 'wisteria'
  | 'ginkgo'
  // Wing B — Flower (8)
  | 'sunflower'
  | 'tulip'
  | 'lotus'
  | 'orchid'
  | 'marigold'
  | 'lavender'
  | 'protea'
  | 'hydrangea'
  // Wing C — Tropical (4)
  | 'monstera'
  | 'fern'
  | 'birdOfParadise'
  | 'bamboo'
  // Wing D — Sculptural (4)
  | 'cactus'
  | 'agave'
  | 'jade'
  | 'baobab';

export type PlantSpeciesMeta = {
  id: PlantSpeciesId;
  name: string;
  latinName: string;
  wing: PlantWing;
  vesselShape: VesselShape;
  potTone: PotTone;
  stemColor: string;
  leafPrimary: string;
  leafLight: string;
  leafShadow: string;
  bloomColor: string;
  bloomLight: string;
  tagline: string;
  discoveryNote: string;
};

export type CultivarMeta = {
  id: CultivarTier;
  name: string;
  badgeLabel: string;
  rimColor: string;
  rimHighlight: string;
  description: string;
};

export type CultivarPalette = {
  leafPrimary: string;
  leafLight: string;
  leafShadow: string;
  bloomColor: string;
  bloomLight: string;
  stemColor: string;
};

export const PLANT_SPECIES_LIST: readonly PlantSpeciesMeta[] = [
  // ==========================================================================
  // Wing A — Tree (8)
  // ==========================================================================
  {
    id: 'maple',
    name: 'Japanese Maple',
    latinName: 'Acer palmatum',
    wing: 'tree',
    vesselShape: 'dish',
    potTone: 'slate',
    stemColor: '#5E4438',
    leafPrimary: '#D94B38',
    leafLight: '#F0755E',
    leafShadow: '#9E2E20',
    bloomColor: '#F5B544',
    bloomLight: '#FCE09B',
    tagline: 'Sculpted crimson foliage tiers rising from a dark trunk',
    discoveryNote:
      'Cultivated for centuries in quiet courtyard gardens, its layered autumn canopy glows brightest as effort compounds.',
  },
  {
    id: 'sakura',
    name: 'Cherry Blossom',
    latinName: 'Prunus serrulata',
    wing: 'tree',
    vesselShape: 'fluted',
    potTone: 'sandstone',
    stemColor: '#6B4C42',
    leafPrimary: '#E883A8',
    leafLight: '#F9B4CD',
    leafShadow: '#BD557C',
    bloomColor: '#FFE0EC',
    bloomLight: '#FFF5F9',
    tagline: 'Graceful forked branches bursting into folded sakura clouds',
    discoveryNote:
      'Fleeting in nature yet timeless in the conservatory, each completed step coaxes another cloud of pale pink petals.',
  },
  {
    id: 'pine',
    name: 'Valley Pine',
    latinName: 'Pinus thunbergii',
    wing: 'tree',
    vesselShape: 'classic',
    potTone: 'terracotta',
    stemColor: '#694A35',
    leafPrimary: '#247A53',
    leafLight: '#43A376',
    leafShadow: '#165237',
    bloomColor: '#E8A838',
    bloomLight: '#FCE09B',
    tagline: 'Tiered alpine whorls climbing to a golden-crowned peak',
    discoveryNote:
      'Steadfast through wind and winter alike, this evergreen builds quiet resilience one needle-tuft tier at a time.',
  },
  {
    id: 'bonsai',
    name: 'Stone Bonsai',
    latinName: 'Juniperus procumbens',
    wing: 'tree',
    vesselShape: 'dish',
    potTone: 'slate',
    stemColor: '#73533E',
    leafPrimary: '#368C64',
    leafLight: '#5BB58B',
    leafShadow: '#205E41',
    bloomColor: '#DF563B',
    bloomLight: '#F59680',
    tagline: 'Gnarled architectural trunk supporting calm emerald clouds',
    discoveryNote:
      'Shaped by patience rather than haste, its windswept silhouette turns small daily finishes into living sculpture.',
  },
  {
    id: 'citrus',
    name: 'Citrus Tree',
    latinName: 'Citrus reticulata',
    wing: 'tree',
    vesselShape: 'classic',
    potTone: 'terracotta',
    stemColor: '#73563D',
    leafPrimary: '#2E8F5B',
    leafLight: '#52B87F',
    leafShadow: '#1C633D',
    bloomColor: '#F29B2E',
    bloomLight: '#FFD166',
    tagline: 'Lush orchard canopy ripening with faceted golden tangerines',
    discoveryNote:
      'Prized in sunlit orangeries, glossy emerald leaves conceal fragrant blossoms that ripen into bright amber fruit.',
  },
  {
    id: 'olive',
    name: 'Silver Olive',
    latinName: 'Olea europaea',
    wing: 'tree',
    vesselShape: 'fluted',
    potTone: 'sandstone',
    stemColor: '#7D6E5D',
    leafPrimary: '#638C74',
    leafLight: '#8CB59D',
    leafShadow: '#426350',
    bloomColor: '#A8C96B',
    bloomLight: '#D8ECAA',
    tagline: 'Mediterranean silvery-sage crown shaped in sunlit air',
    discoveryNote:
      'Ancient symbol of peace and endurance, its pale-silver leaves shimmer softly against weathered limestone.',
  },
  {
    id: 'wisteria',
    name: 'Cascading Wisteria',
    latinName: 'Wisteria floribunda',
    wing: 'tree',
    vesselShape: 'fluted',
    potTone: 'cobalt',
    stemColor: '#685249',
    leafPrimary: '#3E8C62',
    leafLight: '#64B589',
    leafShadow: '#256141',
    bloomColor: '#8F6EE8',
    bloomLight: '#D3C2FA',
    tagline: 'Twining woody boughs draped in violet waterfall racemes',
    discoveryNote:
      'When its arching limbs reach full height, luminous curtains of lilac-violet blossoms spill gracefully downward.',
  },
  {
    id: 'ginkgo',
    name: 'Golden Ginkgo',
    latinName: 'Ginkgo biloba',
    wing: 'tree',
    vesselShape: 'dish',
    potTone: 'ochre',
    stemColor: '#6E5844',
    leafPrimary: '#DDA526',
    leafLight: '#F7CB5C',
    leafShadow: '#A67512',
    bloomColor: '#F5D66B',
    bloomLight: '#FFF1B8',
    tagline: 'Living fossil crowned in luminous fan-shaped gold leaves',
    discoveryNote:
      'Unchanged for millions of years, its delicate pleated fans turn the conservatory warm with autumn sunlight.',
  },

  // ==========================================================================
  // Wing B — Flower (8)
  // ==========================================================================
  {
    id: 'sunflower',
    name: 'Sunlit Sunflower',
    latinName: 'Helianthus annuus',
    wing: 'flower',
    vesselShape: 'classic',
    potTone: 'ochre',
    stemColor: '#3C854E',
    leafPrimary: '#349958',
    leafLight: '#58BD7B',
    leafShadow: '#21693B',
    bloomColor: '#F0AE24',
    bloomLight: '#FFE066',
    tagline: 'Tall sturdy stalk unfolding into a radiant golden sun disc',
    discoveryNote:
      'Following the brightest arc of the glasshouse roof, its geometric seed spiral rewards steady upward momentum.',
  },
  {
    id: 'tulip',
    name: 'Crimson Tulip',
    latinName: 'Tulipa gesneriana',
    wing: 'flower',
    vesselShape: 'classic',
    potTone: 'sandstone',
    stemColor: '#388C5B',
    leafPrimary: '#3A9E68',
    leafLight: '#63C28E',
    leafShadow: '#236B44',
    bloomColor: '#DF4B4B',
    bloomLight: '#FA8989',
    tagline: 'Clean sweeping blade leaves framing a sculpted ruby chalice',
    discoveryNote:
      'Minimal and poised, every leaf curves upward to cradle a saturated scarlet cup at the peak of growth.',
  },
  {
    id: 'lotus',
    name: 'Dew Lotus',
    latinName: 'Nelumbo nucifera',
    wing: 'flower',
    vesselShape: 'dish',
    potTone: 'cobalt',
    stemColor: '#258074',
    leafPrimary: '#1F968A',
    leafLight: '#44BAA9',
    leafShadow: '#156A61',
    bloomColor: '#E56B8C',
    bloomLight: '#F9A8BF',
    tagline: 'Geometric lily pads rising into layered pink lotus petals',
    discoveryNote:
      'Rooted in stillness and emerging spotless above the water dish, its rose-pink crown opens petal by serene petal.',
  },
  {
    id: 'orchid',
    name: 'Moon Orchid',
    latinName: 'Phalaenopsis amabilis',
    wing: 'flower',
    vesselShape: 'fluted',
    potTone: 'slate',
    stemColor: '#347A59',
    leafPrimary: '#2D8A62',
    leafLight: '#52B388',
    leafShadow: '#1B5E41',
    bloomColor: '#8B68E8',
    bloomLight: '#C7B4FA',
    tagline: 'Arching spike strung with cascading lavender moth blossoms',
    discoveryNote:
      'Unfurling along a slender nodding stem, its symmetrical violet wings hold their bloom for weeks of quiet focus.',
  },
  {
    id: 'marigold',
    name: 'Golden Marigold',
    latinName: 'Tagetes erecta',
    wing: 'flower',
    vesselShape: 'classic',
    potTone: 'terracotta',
    stemColor: '#358554',
    leafPrimary: '#3A9E65',
    leafLight: '#60BF87',
    leafShadow: '#236F45',
    bloomColor: '#E89B23',
    bloomLight: '#FFD166',
    tagline: 'Bright saffron geometric blooms multiplying across lush stems',
    discoveryNote:
      'Celebrated in sun-warmed courtyards, ruffled saffron pompons bring unmistakable warmth to every shelf.',
  },
  {
    id: 'lavender',
    name: 'Starlight Lavender',
    latinName: 'Lavandula angustifolia',
    wing: 'flower',
    vesselShape: 'fluted',
    potTone: 'cobalt',
    stemColor: '#56856C',
    leafPrimary: '#5D9477',
    leafLight: '#84BA9D',
    leafShadow: '#3D6952',
    bloomColor: '#7656D6',
    bloomLight: '#B49CF5',
    tagline: 'Fragrant sage tufts sending up stacked violet flower spires',
    discoveryNote:
      'Aromatic grey-green cushions launch slender wands of deep amethyst buds that perfume the evening air.',
  },
  {
    id: 'protea',
    name: 'King Protea',
    latinName: 'Protea cynaroides',
    wing: 'flower',
    vesselShape: 'fluted',
    potTone: 'sandstone',
    stemColor: '#5C6F52',
    leafPrimary: '#4E7E63',
    leafLight: '#77A88C',
    leafShadow: '#335943',
    bloomColor: '#D95F76',
    bloomLight: '#F9B8C6',
    tagline: 'Architectural rose-coral bracts crowning a velvety silver heart',
    discoveryNote:
      'Born on sun-swept fynbos ridges, its chalice of sculpted rose bracts stands like a botanical crown.',
  },
  {
    id: 'hydrangea',
    name: 'Azure Hydrangea',
    latinName: 'Hydrangea macrophylla',
    wing: 'flower',
    vesselShape: 'classic',
    potTone: 'cobalt',
    stemColor: '#3E7855',
    leafPrimary: '#2F855A',
    leafLight: '#54AD80',
    leafShadow: '#1D5B3C',
    bloomColor: '#4D8CE6',
    bloomLight: '#A8CCF9',
    tagline: 'Lush scalloped foliage crowned in abundant sky-blue clusters',
    discoveryNote:
      'Each dense spherical cluster is woven from dozens of starry florets, mirroring how small tasks form grand results.',
  },

  // ==========================================================================
  // Wing C — Tropical (4)
  // ==========================================================================
  {
    id: 'monstera',
    name: 'Folded Monstera',
    latinName: 'Monstera deliciosa',
    wing: 'tropical',
    vesselShape: 'classic',
    potTone: 'terracotta',
    stemColor: '#24754B',
    leafPrimary: '#2B9962',
    leafLight: '#49BC80',
    leafShadow: '#1B6F46',
    bloomColor: '#F2B84B',
    bloomLight: '#FCE09B',
    tagline: 'Broad folded-paper leaves unfurling one by one in morning light',
    discoveryNote:
      'Fenestrated rainforest blades open wider with every milestone, letting warm shafts of glasshouse sun filter through.',
  },
  {
    id: 'fern',
    name: 'Emerald Fern',
    latinName: 'Nephrolepis exaltata',
    wing: 'tropical',
    vesselShape: 'classic',
    potTone: 'sage',
    stemColor: '#26784F',
    leafPrimary: '#2D9E63',
    leafLight: '#55C78B',
    leafShadow: '#1B6B41',
    bloomColor: '#B8DC28',
    bloomLight: '#E0F589',
    tagline: 'Arched feathered fronds radiating outward into a lush fountain',
    discoveryNote:
      'Coiled fiddleheads unwind into crisp emerald plumes, turning humid conservatory corners into living velvet.',
  },
  {
    id: 'birdOfParadise',
    name: 'Bird of Paradise',
    latinName: 'Strelitzia reginae',
    wing: 'tropical',
    vesselShape: 'fluted',
    potTone: 'ochre',
    stemColor: '#2D7A56',
    leafPrimary: '#248A60',
    leafLight: '#4BB386',
    leafShadow: '#165E40',
    bloomColor: '#F06A28',
    bloomLight: '#FFBD59',
    tagline: 'Paddle-shaped tropical blades launching vivid tangerine crests',
    discoveryNote:
      'Sculpted like a crested crane poised in flight, its fiery orange-and-indigo plumage arrives only at full stride.',
  },
  {
    id: 'bamboo',
    name: 'Lucky Bamboo',
    latinName: 'Phyllostachys aurea',
    wing: 'tropical',
    vesselShape: 'dish',
    potTone: 'sage',
    stemColor: '#4D9648',
    leafPrimary: '#3A9B52',
    leafLight: '#66C47B',
    leafShadow: '#236B36',
    bloomColor: '#D4C45A',
    bloomLight: '#F2EAA2',
    tagline: 'Segmented jade culms ascending with crisp whispering leaf fans',
    discoveryNote:
      'Growing node by unmistakable node, hollow yet unbreakable stalks celebrate disciplined rhythm and calm balance.',
  },

  // ==========================================================================
  // Wing D — Sculptural (4)
  // ==========================================================================
  {
    id: 'cactus',
    name: 'Desert Saguaro',
    latinName: 'Carnegiea gigantea',
    wing: 'sculptural',
    vesselShape: 'classic',
    potTone: 'ochre',
    stemColor: '#2E8A60',
    leafPrimary: '#389E6F',
    leafLight: '#5EC495',
    leafShadow: '#226B4A',
    bloomColor: '#EB6146',
    bloomLight: '#FCA18D',
    tagline: 'Faceted column raising sculpted arms crowned in desert blooms',
    discoveryNote:
      'Sentinel of bright arid horizons, its fluted ribs store quiet strength until coral blossoms crown every arm.',
  },
  {
    id: 'agave',
    name: 'Canyon Agave',
    latinName: 'Agave americana',
    wing: 'sculptural',
    vesselShape: 'dish',
    potTone: 'sage',
    stemColor: '#3B8070',
    leafPrimary: '#4B9B82',
    leafLight: '#75C2A9',
    leafShadow: '#2E6E5B',
    bloomColor: '#DF563B',
    bloomLight: '#F6967E',
    tagline: 'Crisp blue-jade rosette fanning outward blade by blade',
    discoveryNote:
      'Chiseled by desert light into mathematical symmetry, each succulent blade locks into a timeless turquoise star.',
  },
  {
    id: 'jade',
    name: 'Heirloom Jade',
    latinName: 'Crassula ovata',
    wing: 'sculptural',
    vesselShape: 'dish',
    potTone: 'terracotta',
    stemColor: '#6F5A49',
    leafPrimary: '#3B9468',
    leafLight: '#66BD91',
    leafShadow: '#246646',
    bloomColor: '#E67B88',
    bloomLight: '#FAC1C9',
    tagline: 'Glossy coin-like leaves clustered atop warm woody trunks',
    discoveryNote:
      'Passed down across generations as a keeper of good fortune, its plump jade foliage blushes rose-pink at the tips.',
  },
  {
    id: 'baobab',
    name: 'Ancient Baobab',
    latinName: 'Adansonia digitata',
    wing: 'sculptural',
    vesselShape: 'dish',
    potTone: 'ochre',
    stemColor: '#8C6A50',
    leafPrimary: '#498A54',
    leafLight: '#73B57E',
    leafShadow: '#2D6036',
    bloomColor: '#F2DEC2',
    bloomLight: '#FFF8EB',
    tagline: 'Monolithic bottle trunk lifting a storybook savanna canopy',
    discoveryNote:
      'Crowning finale of the conservatory collection, its monumental trunk anchors a wide, peaceful umbrella of green.',
  },
] as const;

export const PLANT_SPECIES_BY_ID: Record<PlantSpeciesId, PlantSpeciesMeta> = Object.fromEntries(
  PLANT_SPECIES_LIST.map((species) => [species.id, species]),
) as Record<PlantSpeciesId, PlantSpeciesMeta>;

/**
 * Curated 3-beat Cycle 1 discovery order (Tree -> Flower -> Tropical/Sculptural).
 * Guarantees 24/24 unique discoveries across the first 24 mature plants with zero duplicates.
 */
export const CYCLE_1_DISCOVERY_ORDER: readonly PlantSpeciesId[] = [
  'maple',
  'sunflower',
  'monstera',
  'sakura',
  'hydrangea',
  'cactus',
  'citrus',
  'orchid',
  'bamboo',
  'pine',
  'tulip',
  'jade',
  'wisteria',
  'marigold',
  'fern',
  'olive',
  'protea',
  'agave',
  'ginkgo',
  'lotus',
  'birdOfParadise',
  'bonsai',
  'lavender',
  'baobab',
] as const;

export const CULTIVAR_META: Record<CultivarTier, CultivarMeta> = {
  classic: {
    id: 'classic',
    name: 'Classic Heritage',
    badgeLabel: 'Classic',
    rimColor: '#C87A56',
    rimHighlight: '#E9B596',
    description:
      'True-to-nature conservatory cultivars from your inaugural 24-species discovery cycle.',
  },
  golden: {
    id: 'golden',
    name: 'Golden Sunlit',
    badgeLabel: 'Golden',
    rimColor: '#D99B26',
    rimHighlight: '#FBE08B',
    description:
      'Cycle 2 sunlit cultivars warmed with honeyed amber foliage and gilded bloom highlights.',
  },
  moonlit: {
    id: 'moonlit',
    name: 'Moonlit Frost',
    badgeLabel: 'Moonlit',
    rimColor: '#7E9CD8',
    rimHighlight: '#D7E6FF',
    description:
      'Cycle 3 nocturnal cultivars kissed with silver-blue frostlight and luminous pearl petals.',
  },
  royal: {
    id: 'royal',
    name: 'Royal Sanctuary',
    badgeLabel: 'Royal',
    rimColor: '#9C5CE6',
    rimHighlight: '#E5C8FF',
    description:
      'Cycle 4+ masterwork cultivars steeped in velvet amethyst shadows and sovereign gold.',
  },
};

export function getCultivarTierForCycle(cycle: number): CultivarTier {
  const safeCycle = Number.isFinite(cycle) ? Math.floor(cycle) : 1;
  if (safeCycle <= 1) return 'classic';
  if (safeCycle === 2) return 'golden';
  if (safeCycle === 3) return 'moonlit';
  return 'royal';
}

function parseHexColor(hex: string): [number, number, number] {
  const cleaned = hex.trim().replace(/^#/, '');
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  if (cleaned.length === 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  return [128, 128, 128];
}

function formatHexColor(r: number, g: number, b: number): string {
  const clampByte = (value: number): string =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${clampByte(r)}${clampByte(g)}${clampByte(b)}`;
}

function mixHex(baseHex: string, tintHex: string, weight: number): string {
  const t = Math.max(0, Math.min(1, weight));
  const [br, bg, bb] = parseHexColor(baseHex);
  const [tr, tg, tb] = parseHexColor(tintHex);
  return formatHexColor(br + (tr - br) * t, bg + (tg - bg) * t, bb + (tb - bb) * t);
}

/**
 * Pure hex color blender returning shifted botanical foliage, bloom, and stem
 * hues so Cycles 2+ exhibit unmistakable Golden Sunlit, Moonlit Frost, and
 * Royal Sanctuary cultivar richness while preserving species identity.
 */
export function resolveCultivarPalette(
  species: PlantSpeciesMeta,
  tier: CultivarTier,
): CultivarPalette {
  if (tier === 'classic') {
    return {
      leafPrimary: species.leafPrimary,
      leafLight: species.leafLight,
      leafShadow: species.leafShadow,
      bloomColor: species.bloomColor,
      bloomLight: species.bloomLight,
      stemColor: species.stemColor,
    };
  }

  if (tier === 'golden') {
    return {
      leafPrimary: mixHex(species.leafPrimary, '#E5B23A', 0.28),
      leafLight: mixHex(species.leafLight, '#FFE580', 0.36),
      leafShadow: mixHex(species.leafShadow, '#8F6218', 0.26),
      bloomColor: mixHex(species.bloomColor, '#F6BA32', 0.32),
      bloomLight: mixHex(species.bloomLight, '#FFF2B2', 0.4),
      stemColor: mixHex(species.stemColor, '#9A7438', 0.24),
    };
  }

  if (tier === 'moonlit') {
    return {
      leafPrimary: mixHex(species.leafPrimary, '#6E95C8', 0.34),
      leafLight: mixHex(species.leafLight, '#CFE4FF', 0.42),
      leafShadow: mixHex(species.leafShadow, '#283B66', 0.36),
      bloomColor: mixHex(species.bloomColor, '#A8C4F5', 0.34),
      bloomLight: mixHex(species.bloomLight, '#EEF5FF', 0.44),
      stemColor: mixHex(species.stemColor, '#596A8A', 0.3),
    };
  }

  // 'royal'
  return {
    leafPrimary: mixHex(species.leafPrimary, '#7D4AC4', 0.28),
    leafLight: mixHex(species.leafLight, '#D5B3FF', 0.34),
    leafShadow: mixHex(species.leafShadow, '#3A1C63', 0.36),
    bloomColor: mixHex(species.bloomColor, '#C96EF0', 0.3),
    bloomLight: mixHex(species.bloomLight, '#FFE8A3', 0.38),
    stemColor: mixHex(species.stemColor, '#5D3D6E', 0.28),
  };
}

/**
 * Strides coprime to 24 (gcd(stride, 24) === 1).
 * Multiplying indexInCycle by any coprime stride mod 24 guarantees a strict
 * bijection across all 24 species in every cycle (zero duplicates), while also
 * rotating cleanly across the 3 conservatory beats (since gcd(stride, 3) === 1).
 */
const CYCLE_PERMUTATION_STRIDES = [5, 7, 11, 13, 17, 19, 23] as const;

export function getSpeciesForPlantNumber(
  plantNumber: number,
  preferredSpeciesId?: PlantSpeciesId | null,
): PlantSpeciesId {
  const total = CYCLE_1_DISCOVERY_ORDER.length;
  const safePlantNumber = Math.max(1, Math.floor(Number.isFinite(plantNumber) ? plantNumber : 1));
  const cycle = Math.floor((safePlantNumber - 1) / total) + 1;
  const indexInCycle = (safePlantNumber - 1) % total;

  if (cycle === 1) {
    return CYCLE_1_DISCOVERY_ORDER[indexInCycle];
  }

  if (preferredSpeciesId && preferredSpeciesId in PLANT_SPECIES_BY_ID) {
    return preferredSpeciesId;
  }

  const cycleOffsetIndex = cycle - 2;
  const stride = CYCLE_PERMUTATION_STRIDES[cycleOffsetIndex % CYCLE_PERMUTATION_STRIDES.length];
  const offset = ((cycle - 1) * 5 + 2) % total;
  const permutedIndex = (indexInCycle * stride + offset) % total;
  return CYCLE_1_DISCOVERY_ORDER[permutedIndex];
}
