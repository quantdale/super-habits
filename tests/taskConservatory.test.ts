import { describe, expect, it } from 'vitest';
import type { Todo } from '@/core/db/types';
import {
  CULTIVAR_META,
  CYCLE_1_DISCOVERY_ORDER,
  PLANT_SPECIES_BY_ID,
  PLANT_SPECIES_LIST,
  getCultivarTierForCycle,
  getSpeciesForPlantNumber,
  resolveCultivarPalette,
  type CultivarTier,
  type PlantSpeciesId,
} from '@/reboot/progression/botanicalCatalog';
import {
  TASKS_PER_PLANT,
  TOTAL_SPECIES_COUNT,
  computeTaskConservatoryState,
  describeBotanicalStage,
} from '@/reboot/progression/taskConservatory';

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

function makeCompletedTodo(index: number, overrides: Partial<Todo> = {}): Todo {
  // Spread across sequential timestamps so sort order is deterministic
  const baseMs = Date.UTC(2026, 0, 1, 9, 0, 0) + index * 60_000;
  const iso = new Date(baseMs).toISOString();
  return {
    id: `todo-${String(index).padStart(4, '0')}`,
    title: `Task ${index + 1}`,
    notes: null,
    completed: 1,
    completed_at: iso,
    due_date: null,
    priority: 'normal',
    sort_order: index,
    recurrence: null,
    recurrence_id: null,
    project_id: null,
    goal_id: null,
    created_at: iso,
    updated_at: iso,
    deleted_at: null,
    ...overrides,
  };
}

function makeCompletedTodos(count: number): Todo[] {
  return Array.from({ length: count }, (_, idx) => makeCompletedTodo(idx));
}

describe('Botanical Conservatory Catalog (24 Species & Cultivars)', () => {
  it('registers all 24 unique species across 4 wings (8 tree, 8 flower, 4 tropical, 4 sculptural)', () => {
    expect(PLANT_SPECIES_LIST).toHaveLength(24);
    expect(TOTAL_SPECIES_COUNT).toBe(24);
    expect(new Set(PLANT_SPECIES_LIST.map((s) => s.id)).size).toBe(24);

    const wingCounts = { tree: 0, flower: 0, tropical: 0, sculptural: 0 };
    for (const species of PLANT_SPECIES_LIST) {
      wingCounts[species.wing] += 1;
      expect(PLANT_SPECIES_BY_ID[species.id]).toBe(species);
      expect(species.name.trim().length).toBeGreaterThan(0);
      expect(species.latinName.trim().length).toBeGreaterThan(0);
      expect(species.tagline.trim().length).toBeGreaterThan(0);
      expect(species.discoveryNote.trim().length).toBeGreaterThan(0);
      expect(HEX_COLOR_RE.test(species.stemColor)).toBe(true);
      expect(HEX_COLOR_RE.test(species.leafPrimary)).toBe(true);
      expect(HEX_COLOR_RE.test(species.leafLight)).toBe(true);
      expect(HEX_COLOR_RE.test(species.leafShadow)).toBe(true);
      expect(HEX_COLOR_RE.test(species.bloomColor)).toBe(true);
      expect(HEX_COLOR_RE.test(species.bloomLight)).toBe(true);
    }

    expect(wingCounts).toEqual({
      tree: 8,
      flower: 8,
      tropical: 4,
      sculptural: 4,
    });
  });

  it('defines a strict 24-species bijection for Cycle 1 and Cycles 2–5 with zero duplicates per cycle', () => {
    const allIds = new Set(PLANT_SPECIES_LIST.map((s) => s.id));

    expect(CYCLE_1_DISCOVERY_ORDER).toHaveLength(24);
    expect(new Set(CYCLE_1_DISCOVERY_ORDER)).toEqual(allIds);

    for (let cycle = 1; cycle <= 5; cycle++) {
      const startPlant = (cycle - 1) * 24 + 1;
      const cycleSpecies: PlantSpeciesId[] = [];
      for (let offset = 0; offset < 24; offset++) {
        cycleSpecies.push(getSpeciesForPlantNumber(startPlant + offset));
      }
      expect(cycleSpecies, `Cycle ${cycle} length`).toHaveLength(24);
      expect(new Set(cycleSpecies).size, `Cycle ${cycle} zero duplicates`).toBe(24);
      expect(new Set(cycleSpecies), `Cycle ${cycle} covers all 24 species`).toEqual(allIds);
    }
  });

  it('maps cycle numbers to cultivar tiers and resolves valid hex palettes for every species and tier', () => {
    expect(getCultivarTierForCycle(0)).toBe('classic');
    expect(getCultivarTierForCycle(1)).toBe('classic');
    expect(getCultivarTierForCycle(2)).toBe('golden');
    expect(getCultivarTierForCycle(3)).toBe('moonlit');
    expect(getCultivarTierForCycle(4)).toBe('royal');
    expect(getCultivarTierForCycle(5)).toBe('royal');
    expect(getCultivarTierForCycle(12)).toBe('royal');

    const tiers: CultivarTier[] = ['classic', 'golden', 'moonlit', 'royal'];
    for (const tier of tiers) {
      expect(HEX_COLOR_RE.test(CULTIVAR_META[tier].rimColor)).toBe(true);
      expect(HEX_COLOR_RE.test(CULTIVAR_META[tier].rimHighlight)).toBe(true);
    }

    for (const species of PLANT_SPECIES_LIST) {
      const classic = resolveCultivarPalette(species, 'classic');
      expect(classic).toEqual({
        leafPrimary: species.leafPrimary,
        leafLight: species.leafLight,
        leafShadow: species.leafShadow,
        bloomColor: species.bloomColor,
        bloomLight: species.bloomLight,
        stemColor: species.stemColor,
      });

      for (const tier of ['golden', 'moonlit', 'royal'] as const) {
        const shifted = resolveCultivarPalette(species, tier);
        for (const color of Object.values(shifted)) {
          expect(HEX_COLOR_RE.test(color), `${species.id} ${tier} valid hex`).toBe(true);
        }
        // Shifted tiers must produce distinct foliage/bloom tint from classic
        expect(shifted.leafPrimary.toUpperCase()).not.toBe(classic.leafPrimary.toUpperCase());
      }
    }
  });

  it('describes all 21 botanical stages (0..20) with distinct non-empty titles, subtitles, and acts', () => {
    const titles = new Set<string>();
    const subtitles = new Set<string>();
    const acts = new Set<string>();

    for (let step = 0; step <= TASKS_PER_PLANT; step++) {
      const desc = describeBotanicalStage(step);
      expect(desc.title.trim().length, `step ${step} title`).toBeGreaterThan(0);
      expect(desc.subtitle.trim().length, `step ${step} subtitle`).toBeGreaterThan(0);
      expect(desc.actLabel.trim().length, `step ${step} actLabel`).toBeGreaterThan(0);
      titles.add(desc.title);
      subtitles.add(desc.subtitle);
      acts.add(desc.actLabel);
    }

    expect(titles.size).toBe(21);
    expect(subtitles.size).toBe(21);
    expect(acts.size).toBe(7);

    // Clamping bounds
    expect(describeBotanicalStage(-5)).toEqual(describeBotanicalStage(0));
    expect(describeBotanicalStage(99)).toEqual(describeBotanicalStage(20));
    expect(describeBotanicalStage(Number.NaN)).toEqual(describeBotanicalStage(0));
  });
});

describe('computeTaskConservatoryState (20-Stage Progression Engine)', () => {
  it('starts Plant #1 at Stage 0/20 with 0 tasks, advances to 19/20, and matures cleanly at 20 tasks', () => {
    const todayKey = '2026-04-15';

    // 0 tasks -> Plant #1 (maple) at Stage 0/20
    const s0 = computeTaskConservatoryState([], todayKey);
    expect(s0.totalCompletedTasks).toBe(0);
    expect(s0.matureSpecimens).toHaveLength(0);
    expect(s0.justMaturedSpecimen).toBeNull();
    expect(s0.activePlant).toMatchObject({
      plantNumber: 1,
      cycle: 1,
      cultivarTier: 'classic',
      speciesId: CYCLE_1_DISCOVERY_ORDER[0],
      growthStep: 0,
      tasksCompletedInPlant: 0,
      tasksRemaining: 20,
      isBrandNewDiscovery: true,
    });
    expect(s0.skyPhase).toBe('mist');

    // 19 tasks -> Plant #1 at Stage 19/20
    const s19 = computeTaskConservatoryState(makeCompletedTodos(19), todayKey);
    expect(s19.totalCompletedTasks).toBe(19);
    expect(s19.matureSpecimens).toHaveLength(0);
    expect(s19.justMaturedSpecimen).toBeNull();
    expect(s19.activePlant).toMatchObject({
      plantNumber: 1,
      speciesId: CYCLE_1_DISCOVERY_ORDER[0],
      growthStep: 19,
      tasksCompletedInPlant: 19,
      tasksRemaining: 1,
    });
    expect(s19.skyPhase).toBe('radiant');

    // 20 tasks -> Plant #1 mature, Plant #2 (sunflower) at Stage 0/20, justMaturedSpecimen = Plant #1
    const s20 = computeTaskConservatoryState(makeCompletedTodos(20), todayKey);
    expect(s20.totalCompletedTasks).toBe(20);
    expect(s20.totalMatureCount).toBe(1);
    expect(s20.uniqueDiscoveredCount).toBe(1);
    expect(s20.matureSpecimens).toHaveLength(1);
    expect(s20.matureSpecimens[0]).toMatchObject({
      plantNumber: 1,
      cycle: 1,
      cultivarTier: 'classic',
      speciesId: CYCLE_1_DISCOVERY_ORDER[0],
    });
    expect(s20.justMaturedSpecimen).toEqual(s20.matureSpecimens[0]);
    expect(s20.activePlant).toMatchObject({
      plantNumber: 2,
      cycle: 1,
      cultivarTier: 'classic',
      speciesId: CYCLE_1_DISCOVERY_ORDER[1],
      growthStep: 0,
      tasksCompletedInPlant: 0,
      tasksRemaining: 20,
      isBrandNewDiscovery: true,
    });
  });

  it('persists growth cumulatively across tasks completed in different weeks and months', () => {
    const crossWeekTodos: Todo[] = [
      ...Array.from({ length: 7 }, (_, i) =>
        makeCompletedTodo(i, {
          completed_at: `2026-01-${String(3 + i).padStart(2, '0')}T10:00:00.000Z`,
        }),
      ),
      ...Array.from({ length: 8 }, (_, i) =>
        makeCompletedTodo(7 + i, {
          completed_at: `2026-02-${String(10 + i).padStart(2, '0')}T14:00:00.000Z`,
        }),
      ),
      ...Array.from({ length: 10 }, (_, i) =>
        makeCompletedTodo(15 + i, {
          completed_at: `2026-03-${String(15 + i).padStart(2, '0')}T16:00:00.000Z`,
        }),
      ),
    ];

    const state = computeTaskConservatoryState(crossWeekTodos, '2026-04-15');
    expect(state.totalCompletedTasks).toBe(25);
    expect(state.totalMatureCount).toBe(1);
    expect(state.activePlant.plantNumber).toBe(2);
    expect(state.activePlant.growthStep).toBe(5);
    expect(state.activePlant.tasksRemaining).toBe(15);
    expect(state.completedTodayCount).toBe(0);
  });

  it('preserves strict undo invariance when task #20 is unchecked', () => {
    const todos = makeCompletedTodos(20);
    const matured = computeTaskConservatoryState(todos, '2026-01-01');
    expect(matured.matureSpecimens).toHaveLength(1);
    expect(matured.activePlant.plantNumber).toBe(2);
    expect(matured.activePlant.growthStep).toBe(0);
    expect(matured.justMaturedSpecimen?.plantNumber).toBe(1);

    // Undo task #20 by toggling completed back to 0
    const afterUndo = todos.map((t, idx) =>
      idx === 19 ? { ...t, completed: 0 as const, completed_at: null } : t,
    );
    const reverted = computeTaskConservatoryState(afterUndo, '2026-01-01');
    expect(reverted.totalCompletedTasks).toBe(19);
    expect(reverted.totalMatureCount).toBe(0);
    expect(reverted.matureSpecimens).toHaveLength(0);
    expect(reverted.justMaturedSpecimen).toBeNull();
    expect(reverted.activePlant).toMatchObject({
      plantNumber: 1,
      speciesId: CYCLE_1_DISCOVERY_ORDER[0],
      growthStep: 19,
      tasksCompletedInPlant: 19,
      tasksRemaining: 1,
    });
  });

  it('excludes soft-deleted completed tasks and incomplete tasks', () => {
    const todos: Todo[] = [
      ...makeCompletedTodos(5),
      makeCompletedTodo(5, { deleted_at: '2026-01-02T00:00:00.000Z' }),
      makeCompletedTodo(6, { deleted_at: '2026-01-03T00:00:00.000Z' }),
      makeCompletedTodo(7, { completed: 0, completed_at: null }),
    ];

    const state = computeTaskConservatoryState(todos, '2026-01-01');
    expect(state.totalCompletedTasks).toBe(5);
    expect(state.activePlant.growthStep).toBe(5);
    expect(state.activePlant.tasksRemaining).toBe(15);
  });

  it('keeps the species each plant after the 24th was planted as', () => {
    const todos = makeCompletedTodos(530);
    const grown = (planted?: Record<string, string>) =>
      computeTaskConservatoryState(todos, '2026-06-01', 'fern', planted);
    const defaults = grown().matureSpecimens.map((plant) => plant.speciesId);
    const kept = grown({ 1: 'sakura', 25: 'sakura', 26: 'not-a-plant', 27: 'baobab' });
    // The first 24 are fixed, and an unknown or missing record keeps the default.
    expect(kept.matureSpecimens.map((plant) => plant.speciesId)).toEqual(
      defaults.map((id, index) => (index === 24 ? 'sakura' : id)),
    );
    // A plant that has started keeps its species; only an unplanted seed follows the choice.
    expect(kept.activePlant).toMatchObject({ plantNumber: 27, speciesId: 'baobab' });
    const unplanted = computeTaskConservatoryState(todos.slice(0, 520), '2026-06-01', 'sakura', {
      27: 'baobab',
    });
    expect(unplanted.activePlant).toMatchObject({ plantNumber: 27, speciesId: 'sakura' });
  });

  it('completes Cycle 1 at 480 tasks, enables next-seed choice at Stage 0, honors preferredNextSpeciesId, and locks at Stage >= 1', () => {
    // During Cycle 1 (e.g., 20 tasks), preferredNextSpeciesId is ignored and canChooseNextSeed is false
    const cycle1Check = computeTaskConservatoryState(
      makeCompletedTodos(20),
      '2026-06-01',
      'baobab',
    );
    expect(cycle1Check.isCycle1Complete).toBe(false);
    expect(cycle1Check.canChooseNextSeed).toBe(false);
    expect(cycle1Check.activePlant.speciesId).toBe(CYCLE_1_DISCOVERY_ORDER[1]);

    // At 480 tasks (24 * 20): Cycle 1 complete, Plant #25 is Cycle 2 ('golden'), Stage 0/20
    const todos480 = makeCompletedTodos(480);
    const cycleComplete = computeTaskConservatoryState(todos480, '2026-06-01', 'sakura');
    expect(cycleComplete.totalMatureCount).toBe(24);
    expect(cycleComplete.uniqueDiscoveredCount).toBe(24);
    expect(cycleComplete.isCycle1Complete).toBe(true);
    expect(cycleComplete.canChooseNextSeed).toBe(true);
    expect(cycleComplete.activePlant).toMatchObject({
      plantNumber: 25,
      cycle: 2,
      cultivarTier: 'golden',
      speciesId: 'sakura',
      growthStep: 0,
      tasksRemaining: 20,
      isBrandNewDiscovery: false,
    });
    expect(cycleComplete.justMaturedSpecimen).toMatchObject({
      plantNumber: 24,
      speciesId: CYCLE_1_DISCOVERY_ORDER[23],
    });

    // At 481 tasks (Stage 1/20): seed selection locks (canChooseNextSeed === false)
    const todos481 = makeCompletedTodos(481);
    const stage1Locked = computeTaskConservatoryState(todos481, '2026-06-01', 'sakura');
    expect(stage1Locked.isCycle1Complete).toBe(true);
    expect(stage1Locked.canChooseNextSeed).toBe(false);
    expect(stage1Locked.justMaturedSpecimen).toBeNull();
    expect(stage1Locked.activePlant).toMatchObject({
      plantNumber: 25,
      cycle: 2,
      cultivarTier: 'golden',
      speciesId: 'sakura',
      growthStep: 1,
      tasksCompletedInPlant: 1,
      tasksRemaining: 19,
    });
  });
});
