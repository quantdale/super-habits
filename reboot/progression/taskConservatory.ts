/* ============================================================================
 * TASKS — LIVING BOTANICAL CONSERVATORY: 20-STAGE PROGRESSION ENGINE
 * Pure TypeScript module (no DB, no React).
 * ============================================================================ */

import type { Todo } from '@/core/db/types';
import { toDateKey } from '@/lib/time';
import {
  PLANT_SPECIES_BY_ID,
  PLANT_SPECIES_LIST,
  getCultivarTierForCycle,
  getSpeciesForPlantNumber,
  type CultivarTier,
  type PlantSpeciesId,
  type PlantSpeciesMeta,
} from '@/reboot/progression/botanicalCatalog';

export const TASKS_PER_PLANT = 20;
export const TOTAL_SPECIES_COUNT = PLANT_SPECIES_LIST.length;

export type CompletedSpecimenRecord = {
  plantNumber: number;
  cycle: number;
  cultivarTier: CultivarTier;
  speciesId: PlantSpeciesId;
  startedAt: string | null;
  maturedAt: string | null;
  nourishingTaskTitles: string[];
};

export type ActivePlantProgress = {
  plantNumber: number;
  cycle: number;
  cultivarTier: CultivarTier;
  speciesId: PlantSpeciesId;
  species: PlantSpeciesMeta;
  /** Current growth step for the active vessel (0..19 during growth; up to 20 in stage descriptions). */
  growthStep: number;
  /** Completed tasks currently nourishing this specimen (0..19). */
  tasksCompletedInPlant: number;
  /** Remaining tasks required to mature this specimen (1..20). */
  tasksRemaining: number;
  stageTitle: string;
  stageSubtitle: string;
  actLabel: string;
  isBrandNewDiscovery: boolean;
  recentNourishingTasks: string[];
};

export type ConservatorySkyPhase = 'mist' | 'dawn' | 'sunlit' | 'golden' | 'radiant';

export type BotanicalStageDescription = {
  title: string;
  subtitle: string;
  actLabel: string;
};

export type TaskConservatoryState = {
  totalCompletedTasks: number;
  completedTodayCount: number;
  activePlant: ActivePlantProgress;
  matureSpecimens: CompletedSpecimenRecord[];
  discoveredSpeciesIds: PlantSpeciesId[];
  uniqueDiscoveredCount: number;
  totalMatureCount: number;
  isCycle1Complete: boolean;
  canChooseNextSeed: boolean;
  justMaturedSpecimen: CompletedSpecimenRecord | null;
  skyPhase: ConservatorySkyPhase;
  headline: string;
  subline: string;
};

const BOTANICAL_STAGES: readonly BotanicalStageDescription[] = [
  // Act I — Germination (0..2)
  {
    title: 'Empty Vessel',
    subtitle: 'Fresh sifted loam rests inside a clean stoneware vessel, ready for your first task.',
    actLabel: 'Act I · Germination',
  },
  {
    title: 'Planted Seed',
    subtitle: 'Your first finished task presses a living seed beneath warm conservatory soil.',
    actLabel: 'Act I · Germination',
  },
  {
    title: 'Breaking Soil',
    subtitle: 'A tender crook parts the damp surface as quiet subterranean roots take hold.',
    actLabel: 'Act I · Germination',
  },
  // Act II — Emergence (3..5)
  {
    title: 'First Cotyledons',
    subtitle: 'Twin seed leaves unfold to drink in the morning glasshouse light.',
    actLabel: 'Act II · Emergence',
  },
  {
    title: 'Rooted Shoot',
    subtitle: 'A confident green stem lifts clear of the rim, anchored by steady momentum.',
    actLabel: 'Act II · Emergence',
  },
  {
    title: 'Core Axis',
    subtitle: 'The central stalk thickens into a resilient upright spine for all future growth.',
    actLabel: 'Act II · Emergence',
  },
  // Act III — Structure (6..8)
  {
    title: 'Left Foundation',
    subtitle: 'The first primary bough extends outward, establishing silhouette and balance.',
    actLabel: 'Act III · Structure',
  },
  {
    title: 'Right Counterbalance',
    subtitle:
      'An opposing limb answers across the vessel, framing an unmistakable botanical posture.',
    actLabel: 'Act III · Structure',
  },
  {
    title: 'Mid-Height Architecture',
    subtitle: 'Upper nodes lock into place as the specimen claims vertical presence.',
    actLabel: 'Act III · Structure',
  },
  // Act IV — Canopy (9..11)
  {
    title: 'Secondary Limbs',
    subtitle: 'Finer branching tiers fork outward, multiplying places for new leaves to gather.',
    actLabel: 'Act IV · Canopy',
  },
  {
    title: 'Primary Foliage',
    subtitle: 'Signature leaves open in full color, revealing the species’ unmistakable character.',
    actLabel: 'Act IV · Canopy',
  },
  {
    title: 'Asymmetric Counter-Mass',
    subtitle: 'Sculpted foliage clusters weight the silhouette with organic conservatory poise.',
    actLabel: 'Act IV · Canopy',
  },
  // Act V — Crown (12..14)
  {
    title: 'Full Architectural Frame',
    subtitle: 'Every major structural tier is woven together into a complete living skeleton.',
    actLabel: 'Act V · Crown',
  },
  {
    title: 'Apex Crown',
    subtitle: 'The uppermost crest lifts toward the conservatory skylights in full stature.',
    actLabel: 'Act V · Crown',
  },
  {
    title: 'Buds & Early Fruit',
    subtitle: 'Tightly furled buds and nascent accents appear along the sunlit branch tips.',
    actLabel: 'Act V · Crown',
  },
  // Act VI — Bloom (15..17)
  {
    title: 'Lush Conservatory Fill',
    subtitle: 'Dense interior foliage fills every gap with layered depth and shadow.',
    actLabel: 'Act VI · Bloom',
  },
  {
    title: 'Swelling Color',
    subtitle: 'Tight calyxes split to flash rich pigment across the upper canopy.',
    actLabel: 'Act VI · Bloom',
  },
  {
    title: 'First Blooms',
    subtitle: 'Initial blossoms unfurl in sunlit splendor — the final stretch to maturity begins.',
    actLabel: 'Act VI · Bloom',
  },
  // Act VII — Radiance (18..20)
  {
    title: 'Full Floral Flush',
    subtitle: 'Abundant blooms and ripening accents sweep across the entire silhouette.',
    actLabel: 'Act VII · Radiance',
  },
  {
    title: 'Golden Tips',
    subtitle: 'One final task separates this luminous specimen from full Conservatory Maturity.',
    actLabel: 'Act VII · Radiance',
  },
  {
    title: 'Conservatory Maturity',
    subtitle:
      'Twenty finished tasks realized in living form — ready to join your permanent collection.',
    actLabel: 'Act VII · Radiance',
  },
] as const;

export function describeBotanicalStage(step: number): BotanicalStageDescription {
  const safeStep = Number.isFinite(step)
    ? Math.max(0, Math.min(TASKS_PER_PLANT, Math.round(step)))
    : 0;
  const stage = BOTANICAL_STAGES[safeStep];
  return {
    title: stage.title,
    subtitle: stage.subtitle,
    actLabel: stage.actLabel,
  };
}

/** The plant that the `taskNumber`th finished task feeds, and the step it brings it to. */
export type FedPlant = Pick<
  ActivePlantProgress,
  'plantNumber' | 'cycle' | 'cultivarTier' | 'species' | 'growthStep'
>;

/**
 * `shown` is the growing plant as displayed when the task was pressed. A fast run of tasks can
 * already be feeding a later plant than that one.
 */
export function plantFedBy(
  taskNumber: number,
  shown: Pick<ActivePlantProgress, 'plantNumber' | 'cycle' | 'speciesId'>,
): FedPlant {
  const plantNumber = Math.max(1, Math.ceil(taskNumber / TASKS_PER_PLANT));
  const cycle = Math.floor((plantNumber - 1) / TOTAL_SPECIES_COUNT) + 1;
  // A chosen seed keeps being planted, so the plant on screen shows whether there is one.
  const chosen =
    shown.speciesId === getSpeciesForPlantNumber(shown.plantNumber) ? null : shown.speciesId;
  const speciesId =
    plantNumber === shown.plantNumber
      ? shown.speciesId
      : getSpeciesForPlantNumber(plantNumber, chosen);
  return {
    plantNumber,
    cycle,
    cultivarTier: getCultivarTierForCycle(cycle),
    species: PLANT_SPECIES_BY_ID[speciesId],
    growthStep: Math.max(0, taskNumber - (plantNumber - 1) * TASKS_PER_PLANT),
  };
}

function getTaskTimestamp(todo: Todo): string {
  return todo.completed_at ?? todo.updated_at ?? todo.created_at ?? '';
}

function getCompletedDateKey(todo: Todo): string | null {
  const timestamp = todo.completed_at ?? todo.updated_at ?? null;
  if (timestamp) {
    const parsed = new Date(timestamp);
    if (!Number.isNaN(parsed.getTime())) {
      return toDateKey(parsed);
    }
  }
  return todo.due_date ?? null;
}

function extractRecentTaskTitles(tasks: readonly Todo[], limit = 5): string[] {
  const titles: string[] = [];
  for (const task of tasks) {
    const trimmed = task.title.trim();
    if (trimmed.length > 0) {
      titles.push(trimmed);
    }
  }
  return titles.slice(-limit);
}

function compareCompletedTodos(a: Todo, b: Todo): number {
  const ta = getTaskTimestamp(a);
  const tb = getTaskTimestamp(b);
  if (ta < tb) return -1;
  if (ta > tb) return 1;
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

function computeSkyPhase(growthStep: number, justMaturedToday: boolean): ConservatorySkyPhase {
  if (justMaturedToday || growthStep >= 17) return 'radiant';
  if (growthStep >= 11) return 'golden';
  if (growthStep >= 5) return 'sunlit';
  if (growthStep >= 1) return 'dawn';
  return 'mist';
}

export function computeTaskConservatoryState(
  todos: Todo[],
  todayKey: string,
  preferredNextSpeciesId?: PlantSpeciesId | null,
  plantedSpecies: Readonly<Record<string, string>> = {},
): TaskConservatoryState {
  /** The recorded species counts as this plant's choice; without one it keeps the default. */
  const plantedAs = (plantNumber: number) =>
    getSpeciesForPlantNumber(plantNumber, plantedSpecies[plantNumber] as PlantSpeciesId);
  const completed: Todo[] = [];
  let completedTodayCount = 0;

  for (const todo of todos) {
    if (todo.deleted_at || todo.completed !== 1) continue;
    completed.push(todo);
    if (getCompletedDateKey(todo) === todayKey) {
      completedTodayCount += 1;
    }
  }

  completed.sort(compareCompletedTodos);

  const totalCompletedTasks = completed.length;
  const totalMatureCount = Math.floor(totalCompletedTasks / TASKS_PER_PLANT);
  const remainder = totalCompletedTasks % TASKS_PER_PLANT;

  const matureSpecimens: CompletedSpecimenRecord[] = [];
  const discoveredSet = new Set<PlantSpeciesId>();
  const discoveredSpeciesIds: PlantSpeciesId[] = [];

  for (let i = 0; i < totalMatureCount; i++) {
    const plantNumber = i + 1;
    const cycle = Math.floor((plantNumber - 1) / TOTAL_SPECIES_COUNT) + 1;
    const cultivarTier = getCultivarTierForCycle(cycle);
    const speciesId = plantedAs(plantNumber);
    const chunkStart = i * TASKS_PER_PLANT;
    const chunk = completed.slice(chunkStart, chunkStart + TASKS_PER_PLANT);
    const firstTs = chunk.length > 0 ? getTaskTimestamp(chunk[0]) : '';
    const lastTs = chunk.length > 0 ? getTaskTimestamp(chunk[chunk.length - 1]) : '';

    matureSpecimens.push({
      plantNumber,
      cycle,
      cultivarTier,
      speciesId,
      startedAt: firstTs.length > 0 ? firstTs : null,
      maturedAt: lastTs.length > 0 ? lastTs : null,
      nourishingTaskTitles: extractRecentTaskTitles(chunk, 5),
    });

    if (!discoveredSet.has(speciesId)) {
      discoveredSet.add(speciesId);
      discoveredSpeciesIds.push(speciesId);
    }
  }

  const uniqueDiscoveredCount = discoveredSpeciesIds.length;
  const isCycle1Complete = uniqueDiscoveredCount >= TOTAL_SPECIES_COUNT;

  const activePlantNumber = totalMatureCount + 1;
  const activeCycle = Math.floor((activePlantNumber - 1) / TOTAL_SPECIES_COUNT) + 1;
  const activeCultivarTier = getCultivarTierForCycle(activeCycle);
  const activeSpeciesId =
    remainder > 0 && plantedSpecies[activePlantNumber]
      ? plantedAs(activePlantNumber)
      : getSpeciesForPlantNumber(activePlantNumber, preferredNextSpeciesId);
  const activeSpecies = PLANT_SPECIES_BY_ID[activeSpeciesId];
  const growthStep = remainder;
  const tasksCompletedInPlant = remainder;
  const tasksRemaining = TASKS_PER_PLANT - remainder;
  const stageDesc = describeBotanicalStage(growthStep);
  const activeChunk = completed.slice(totalMatureCount * TASKS_PER_PLANT);

  const activePlant: ActivePlantProgress = {
    plantNumber: activePlantNumber,
    cycle: activeCycle,
    cultivarTier: activeCultivarTier,
    speciesId: activeSpeciesId,
    species: activeSpecies,
    growthStep,
    tasksCompletedInPlant,
    tasksRemaining,
    stageTitle: stageDesc.title,
    stageSubtitle: stageDesc.subtitle,
    actLabel: stageDesc.actLabel,
    isBrandNewDiscovery: !discoveredSet.has(activeSpeciesId),
    recentNourishingTasks: extractRecentTaskTitles(activeChunk, 5),
  };

  const canChooseNextSeed = isCycle1Complete && activePlant.growthStep === 0;
  const justMaturedSpecimen =
    growthStep === 0 && matureSpecimens.length > 0
      ? matureSpecimens[matureSpecimens.length - 1]
      : null;

  const justMaturedToday =
    justMaturedSpecimen !== null &&
    completed.length >= TASKS_PER_PLANT &&
    getCompletedDateKey(completed[completed.length - 1]) === todayKey;

  const skyPhase = computeSkyPhase(growthStep, justMaturedToday);

  let headline: string;
  let subline: string;

  if (justMaturedSpecimen !== null) {
    const maturedSpecies = PLANT_SPECIES_BY_ID[justMaturedSpecimen.speciesId];
    headline = `${maturedSpecies.name} reached Conservatory Maturity`;
    subline = canChooseNextSeed
      ? 'Choose your next cultivar seed or complete a task to plant the next vessel.'
      : `Vessel #${activePlant.plantNumber} (${activeSpecies.name}) is ready for its first task.`;
  } else if (totalCompletedTasks === 0) {
    headline = 'Your conservatory vessel awaits';
    subline = `Complete your first task to plant ${activeSpecies.name} — ${TASKS_PER_PLANT} tasks grow a full living specimen.`;
  } else if (growthStep >= 17) {
    const remainingLabel = tasksRemaining === 1 ? '1 task' : `${tasksRemaining} tasks`;
    const todaySuffix = completedTodayCount > 0 ? ` · ${completedTodayCount} completed today` : '';
    headline = `${activeSpecies.name} is nearly in full bloom`;
    subline = `${remainingLabel} remaining to reach Conservatory Maturity${todaySuffix}.`;
  } else if (growthStep >= 10) {
    headline = `${activeSpecies.name} · ${stageDesc.title}`;
    subline = `${tasksCompletedInPlant} of ${TASKS_PER_PLANT} tasks nourishing this specimen — ${tasksRemaining} more to maturity.`;
  } else {
    const remainingLabel = tasksRemaining === 1 ? '1 task' : `${tasksRemaining} tasks`;
    headline = `Growing ${activeSpecies.name}`;
    subline = `Step ${growthStep} of ${TASKS_PER_PLANT} (${stageDesc.title}) — ${remainingLabel} until full maturity.`;
  }

  return {
    totalCompletedTasks,
    completedTodayCount,
    activePlant,
    matureSpecimens,
    discoveredSpeciesIds,
    uniqueDiscoveredCount,
    totalMatureCount,
    isCycle1Complete,
    canChooseNextSeed,
    justMaturedSpecimen,
    skyPhase,
    headline,
    subline,
  };
}
