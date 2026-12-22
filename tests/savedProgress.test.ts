import { describe, expect, it } from 'vitest';
import type { Todo } from '@/core/db/types';
import {
  PLANT_SPECIES_LIST,
  getSpeciesForPlantNumber,
  type PlantSpeciesId,
} from '@/reboot/progression/botanicalCatalog';
import { createSavedProgress } from '@/reboot/progression/savedProgress';
import { computeTaskConservatoryState, plantFedBy } from '@/reboot/progression/taskConservatory';

const DAY = '2026-12-23';

/** Presses that report the count each save left behind, as a habit check-in does. */
function habitPresses() {
  const progress = createSavedProgress();
  const announced: string[] = [];
  const press = (id: string, listed: number, saved: Promise<number>, day = DAY) =>
    progress.save({
      day,
      id,
      listed,
      run: () => saved,
      amountAfter: (count) => count,
      settle: ({ before, after }) => {
        announced.push(`${id} ${before}>${after}`);
      },
    });
  return { progress, announced, press };
}

describe('createSavedProgress', () => {
  it('counts overlapping saves of one item from the save before, not from the list', async () => {
    const { announced, press } = habitPresses();
    // Undo, then two check-ins, all pressed while the list still says 1.
    await Promise.all([
      press('habit', 1, Promise.resolve(0)),
      press('habit', 1, Promise.resolve(1)),
      press('habit', 1, Promise.resolve(2)),
    ]);
    expect(announced).toEqual(['habit 1>0', 'habit 0>1', 'habit 1>2']);
  });

  it('settles in the order pressed, even when a later save returns first', async () => {
    const { progress, announced, press } = habitPresses();
    let saveFirst!: (count: number) => void;
    const first = press('a', 0, new Promise((resolve) => (saveFirst = resolve)));
    const second = press('b', 0, Promise.resolve(1));
    await Promise.resolve();
    // The lists may already show both; neither has been announced.
    expect([progress.amount('a', 1), progress.amount('b', 1)]).toEqual([0, 0]);
    saveFirst(1);
    await Promise.all([first, second]);
    expect(announced).toEqual(['a 0>1', 'b 0>1']);
  });

  it('keeps a save that the lists do not show yet, then leaves the item to them', async () => {
    const { progress, press } = habitPresses();
    await press('a', 0, Promise.resolve(1));
    progress.catchUp(() => 0);
    expect(progress.amount('a', 0)).toBe(1);
    progress.catchUp(() => 1);
    // Changed elsewhere since: only the list knows.
    expect(progress.amount('a', 0)).toBe(0);
  });

  it('tells only the last save of a run that nothing waits behind it', async () => {
    const progress = createSavedProgress();
    const waits: boolean[] = [];
    const press = (id: string) =>
      progress.save({
        day: DAY,
        id,
        listed: 0,
        run: () => Promise.resolve(1),
        amountAfter: (count) => count,
        settle: ({ last }) => {
          waits.push(last);
        },
      });
    await Promise.all([press('a'), press('b'), press('c')]);
    await press('d');
    expect(waits).toEqual([false, false, true, true]);
  });

  it('lets a failed save through without holding up or miscounting the next one', async () => {
    const { progress, announced, press } = habitPresses();
    const failing = press('a', 0, Promise.reject(new Error('disk full')));
    const next = press('b', 0, Promise.resolve(1));
    await expect(failing).rejects.toThrow('disk full');
    await next;
    expect(announced).toEqual(['b 0>1']);
    expect(progress.amount('a', 1)).toBe(1);
  });

  it('starts over on a new day', async () => {
    const { progress, press } = habitPresses();
    await press('a', 0, Promise.resolve(1));
    await press('b', 0, Promise.resolve(1), '2026-12-24');
    expect(progress.amount('a', 0)).toBe(0);
  });
});

describe('plantFedBy', () => {
  const state = (finished: number, seed: PlantSpeciesId | null = null) =>
    computeTaskConservatoryState(
      Array.from(
        { length: finished },
        (_, n) =>
          ({
            id: `todo_${String(n).padStart(4, '0')}`,
            title: `Task ${n}`,
            completed: 1,
            completed_at: '2026-01-01T00:00:00.000Z',
          }) as Todo,
      ),
      DAY,
      seed,
    );

  it('agrees with the saved conservatory at and around every maturity', () => {
    for (const finished of [1, 19, 20, 21, 39, 40, 41, 480, 481, 500]) {
      const pressedAt = state(finished - 1).activePlant;
      const saved = state(finished);
      const fed = plantFedBy(finished, pressedAt);
      expect(fed.species).toBe(pressedAt.species);
      const mature = saved.matureSpecimens[saved.matureSpecimens.length - 1];
      const plant = finished % 20 === 0 ? mature : saved.activePlant;
      expect(fed).toMatchObject({
        growthStep: finished % 20 || 20,
        plantNumber: plant.plantNumber,
        cycle: plant.cycle,
        cultivarTier: plant.cultivarTier,
      });
      expect(fed.species.id).toBe(plant.speciesId);
    }
  });

  it('names the plant a fast run has reached, not the one on screen at the press', () => {
    const pressedAt = state(18).activePlant;
    expect([19, 20, 21].map((n) => plantFedBy(n, pressedAt).growthStep)).toEqual([19, 20, 1]);
    expect(plantFedBy(21, pressedAt).species).toBe(state(21).activePlant.species);
  });

  it('keeps a chosen seed through the plant after it', () => {
    const seed = PLANT_SPECIES_LIST.find(({ id }) => id !== getSpeciesForPlantNumber(25))!.id;
    const chosen = state(499, seed).activePlant;
    expect(chosen.speciesId).toBe(seed);
    expect(plantFedBy(500, chosen).species).toBe(chosen.species);
    expect(plantFedBy(501, chosen).species).toBe(state(501, seed).activePlant.species);
  });
});
