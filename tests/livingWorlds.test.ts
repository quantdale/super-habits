import { describe, expect, it } from 'vitest';
import type { CalorieEntry, Habit, Todo } from '@/core/db/types';
import {
  PLANT_SPECIES_LIST,
  TASK_STRUCTURES,
  computeAdaptiveGrowthStep,
  computeConservatoryState,
  computeCulinaryTableState,
  computeHabitPlantState,
  computeMonumentState,
  getStructureForDateKey,
  pickRandomSpecies,
} from '@/reboot/progression/livingWorlds';

const TODAY = '2026-12-15';

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'habit_1',
    name: 'Morning Walk',
    target_per_day: 1,
    reminder_time: null,
    category: 'morning',
    icon: 'wb-sunny',
    color: '#E49B23',
    project_id: null,
    goal_id: null,
    status: 'active',
    unit: 'walk',
    created_at: '2026-12-01T08:00:00.000Z',
    updated_at: '2026-12-01T08:00:00.000Z',
    deleted_at: null,
    ...overrides,
  };
}

function makeTodo(overrides: Partial<Todo> = {}): Todo {
  return {
    id: 'todo_1',
    title: 'Ship milestone',
    notes: null,
    completed: 0,
    completed_at: null,
    due_date: TODAY,
    priority: 'normal',
    sort_order: 0,
    recurrence: null,
    recurrence_id: null,
    project_id: null,
    goal_id: null,
    created_at: '2026-12-15T08:00:00.000Z',
    updated_at: '2026-12-15T08:00:00.000Z',
    deleted_at: null,
    ...overrides,
  };
}

function makeMeal(overrides: Partial<CalorieEntry> = {}): CalorieEntry {
  return {
    id: 'cal_1',
    food_name: 'Salmon Bento',
    calories: 640,
    protein: 42,
    carbs: 58,
    fats: 24,
    fiber: 7,
    meal_type: 'lunch',
    consumed_on: TODAY,
    created_at: '2026-12-15T12:00:00.000Z',
    updated_at: '2026-12-15T12:00:00.000Z',
    deleted_at: null,
    ...overrides,
  };
}

describe('livingWorlds progression engines', () => {
  it('starts every habit at step 0 (empty pot) and adapts 16 growth steps to any daily target + undo', () => {
    // 16 distinct botanical varieties
    expect(PLANT_SPECIES_LIST).toHaveLength(16);
    const picked = pickRandomSpecies(PLANT_SPECIES_LIST.slice(0, 15).map((s) => s.id));
    expect(picked).toBe(PLANT_SPECIES_LIST[15].id);

    // 8-glass habit advances +2 steps per glass (0, 2, 4, 6, 8, 10, 12, 14, 16)
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((c) => computeAdaptiveGrowthStep(c, 8))).toEqual([
      0, 2, 4, 6, 8, 10, 12, 14, 16,
    ]);

    // 16-step habit advances +1 step per check-in
    expect(computeAdaptiveGrowthStep(0, 16)).toBe(0);
    expect(computeAdaptiveGrowthStep(1, 16)).toBe(1);
    expect(computeAdaptiveGrowthStep(9, 16)).toBe(9);
    expect(computeAdaptiveGrowthStep(16, 16)).toBe(16);

    // 100-unit habit starts empty at 0, sprouts immediately at 1, hits halfway at 50, full at 100
    expect(computeAdaptiveGrowthStep(0, 100)).toBe(0);
    expect(computeAdaptiveGrowthStep(1, 100)).toBe(1);
    expect(computeAdaptiveGrowthStep(50, 100)).toBe(8);
    expect(computeAdaptiveGrowthStep(100, 100)).toBe(16);

    // 1-step habit starts empty at 0 and blooms to 16 at 1
    expect(computeAdaptiveGrowthStep(0, 1)).toBe(0);
    expect(computeAdaptiveGrowthStep(1, 1)).toBe(16);

    // Even with prior history, a habit at 0 today starts as an empty pot (step 0) and reverses cleanly on undo
    const waterHabit = makeHabit({ id: 'habit_water', target_per_day: 8 });
    const history = { '2026-12-14': 8, '2026-12-13': 8 };

    const morningStart = computeHabitPlantState(waterHabit, history, TODAY, 0);
    expect(morningStart.growthStep).toBe(0);
    expect(morningStart.growthLabel).toBe('Empty Pot');
    expect(morningStart.streak).toBe(2);

    const glass1 = computeHabitPlantState(waterHabit, history, TODAY, 1);
    expect(glass1.growthStep).toBe(2);
    expect(glass1.wateredToday).toBe(false);

    const glass4 = computeHabitPlantState(waterHabit, history, TODAY, 4);
    expect(glass4.growthStep).toBe(8);

    const glass8 = computeHabitPlantState(waterHabit, history, TODAY, 8);
    expect(glass8.growthStep).toBe(16);
    expect(glass8.wateredToday).toBe(true);
    expect(glass8.streak).toBe(3);

    // Undo back to 0 -> honestly returns to empty pot
    const afterUndo = computeHabitPlantState(waterHabit, history, TODAY, 0);
    expect(afterUndo.growthStep).toBe(0);
    expect(afterUndo.wateredToday).toBe(false);
  });

  it('computes Avocation dew carafe drops accurately for multi-step habits and undo', () => {
    const h1 = makeHabit({ id: 'habit_a', target_per_day: 1 });
    const h2 = makeHabit({ id: 'habit_b', target_per_day: 4, icon: 'water-drop' });

    const mid = computeConservatoryState(
      [h1, h2],
      [
        { habit_id: 'habit_a', date_key: TODAY, count: 1 },
        { habit_id: 'habit_b', date_key: TODAY, count: 2 },
      ],
      { habit_a: 1, habit_b: 2 },
      TODAY,
    );
    expect(mid.wateredHabitsToday).toBe(1);
    expect(mid.dailyDropsCollected).toBe(3);
    expect(mid.dailyDropsGoal).toBe(5);
    expect(mid.skyPhase).toBe('golden');

    const undone = computeConservatoryState([h1, h2], [], { habit_a: 0, habit_b: 0 }, TODAY);
    expect(undone.dailyDropsCollected).toBe(0);
    expect(undone.skyPhase).toBe('mist');
  });

  it('builds Living Monument tiers chronologically, tracks sky lanterns, and retracts on undo', () => {
    const t1 = makeTodo({
      id: 'todo_1',
      title: 'Draft blueprint',
      completed: 1,
      completed_at: '2026-12-15T09:00:00.000Z',
      priority: 'urgent',
    });
    const t2 = makeTodo({
      id: 'todo_2',
      title: 'Review design',
      completed: 1,
      completed_at: '2026-12-15T10:00:00.000Z',
      priority: 'normal',
    });
    const tPast = makeTodo({
      id: 'todo_past',
      title: 'Yesterday task',
      completed: 1,
      completed_at: new Date(2026, 11, 14, 12, 0, 0).toISOString(),
      due_date: '2026-12-14',
    });

    const state = computeMonumentState([t2, t1, tPast], TODAY);
    expect(TASK_STRUCTURES).toHaveLength(7);
    // 2026-12-15 is Tuesday -> Coastal Lighthouse by default
    expect(getStructureForDateKey(TODAY).id).toBe('lighthouse');
    expect(state.structure.id).toBe('lighthouse');
    expect(state.structuralTiersBuilt).toBe(2);
    expect(state.thresholds.raysUnlocked).toBe(false);
    expect(state.pieces[0].todoTitle).toBe('Draft blueprint');
    expect(state.pieces[0].materialTone).toBe('terracotta');
    expect(state.pieces[1].todoTitle).toBe('Review design');
    expect(state.horizonPeaks).toHaveLength(1);
    expect(state.horizonPeaks[0].dateKey).toBe('2026-12-14');

    // Structure override works cleanly (e.g. Wednesday Windmill) & unlocks thresholds at 3, 5, 6
    const sixDone = Array.from({ length: 6 }, (_, i) =>
      makeTodo({
        id: `todo_m_${i}`,
        title: `Milestone ${i + 1}`,
        completed: 1,
        completed_at: `2026-12-15T0${i + 1}:00:00.000Z`,
      }),
    );
    const fullWindmill = computeMonumentState(sixDone, TODAY, 'windmill');
    expect(fullWindmill.structure.id).toBe('windmill');
    expect(fullWindmill.thresholds.raysUnlocked).toBe(true);
    expect(fullWindmill.thresholds.motionUnlocked).toBe(true);
    expect(fullWindmill.thresholds.crownUnlocked).toBe(true);

    // Undo t2 -> monument honestly steps back to 1 tier
    const afterUndo = computeMonumentState(
      [{ ...t2, completed: 0, completed_at: null }, t1, tPast],
      TODAY,
    );
    expect(afterUndo.structuralTiersBuilt).toBe(1);
    expect(afterUndo.remainingOpenCount).toBe(1);
  });

  it('plates Bento courses and fills Macro Vessels truthfully on log and delete', () => {
    const goal = { calories: 2000, protein: 120, carbs: 200, fats: 60 };
    const m1 = makeMeal({
      id: 'cal_b',
      meal_type: 'breakfast',
      calories: 500,
      protein: 35,
      carbs: 55,
      fats: 18,
    });
    const m2 = makeMeal({
      id: 'cal_l',
      meal_type: 'lunch',
      calories: 750,
      protein: 65,
      carbs: 110,
      fats: 32,
    });

    const populated = computeCulinaryTableState([m1, m2], goal, 8, 8);
    expect(populated.platedCourseCount).toBe(2);
    expect(populated.courses.breakfast.plated).toBe(true);
    expect(populated.courses.lunch.plated).toBe(true);
    expect(populated.courses.dinner.plated).toBe(false);
    // Protein 100/120 = 83% -> balanced
    expect(populated.vessels.protein.status).toBe('balanced');
    expect(populated.vessels.carbs.status).toBe('balanced');
    expect(populated.vessels.fats.status).toBe('balanced');
    expect(populated.tableMoodLabel).toBe('HARMONIOUS FEAST');

    // Delete lunch -> platter & vessels immediately revert
    const afterDelete = computeCulinaryTableState([m1], goal, 4, 8);
    expect(afterDelete.platedCourseCount).toBe(1);
    expect(afterDelete.courses.lunch.plated).toBe(false);
    expect(afterDelete.vessels.protein.currentGrams).toBe(35);
    expect(afterDelete.vessels.protein.status).toBe('building');
  });
});
