import { describe, expect, it } from 'vitest';
import type { CalorieEntry, Habit, Todo } from '@/core/db/types';
import { WORLD_PALETTES, type WorldThemeId } from '@/reboot/theme';
import { findExerciseDemoByName, inferExerciseModality } from '@/reboot/workout/exerciseLibrary';
import {
  computeCulinaryTableState,
  computeHabitPlantState,
  computeMonumentState,
} from '@/reboot/progression/livingWorlds';
import { buildInitialLiveSetsForExercise } from '@/reboot/store/useRebootSession';
import type { RoutineExerciseWithSets } from '@/reboot/store/useRebootData';

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('Reboot V2 theme contrast calibration (S04)', () => {
  const themes: WorldThemeId[] = ['atelier', 'terrarium', 'sunset', 'obsidian'];

  it.each(themes)(
    '%s meets WCAG AA (>= 4.5:1) for ink, inkSoft, inkMuted, coral, and green on bg and surface',
    (id) => {
      const p = WORLD_PALETTES[id];
      for (const fg of [p.ink, p.inkSoft, p.inkMuted]) {
        expect(contrastRatio(fg, p.bg), `${id} ${fg} on bg ${p.bg}`).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(fg, p.surface),
          `${id} ${fg} on surface ${p.surface}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrastRatio(p.coral, p.surface), `${id} coral on surface`).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(contrastRatio(p.green, p.surface), `${id} green on surface`).toBeGreaterThanOrEqual(
        4.5,
      );
    },
  );
});

describe('Workout exercise demo matching & modality inference (P14, P15)', () => {
  it('returns null for unrecognized activities instead of false-matching bench press or stretch', () => {
    expect(findExerciseDemoByName('Swimming')).toBeNull();
    expect(findExerciseDemoByName('CustomXYZ')).toBeNull();
    expect(findExerciseDemoByName('Neck rotation')).toBeNull();
    expect(findExerciseDemoByName('')).toBeNull();
  });

  it('resolves exact and recognizable built-in exercises cleanly', () => {
    const bench = findExerciseDemoByName('Barbell Bench Press');
    expect(bench).not.toBeNull();
    expect(bench?.name.toLowerCase()).toContain('bench');

    const pushups = findExerciseDemoByName('Push-ups');
    expect(pushups).not.toBeNull();
  });

  it('infers timed, bodyweight, and weighted_strength modalities honestly', () => {
    expect(inferExerciseModality('Forearm Plank')).toBe('timed');
    expect(inferExerciseModality('Dead Hang 45s')).toBe('timed');
    expect(inferExerciseModality('Push-ups')).toBe('bodyweight');
    expect(inferExerciseModality('Pull-ups')).toBe('bodyweight');
    expect(inferExerciseModality('Barbell Bench Press')).toBe('weighted_strength');
  });

  it('initializes live workout sets from persisted RoutineExerciseSet[] prescriptions (P14)', () => {
    const ex: RoutineExerciseWithSets = {
      id: 'ex_1',
      routine_id: 'wrk_1',
      name: 'Forearm Plank',
      sort_order: 0,
      catalog_exercise_id: null,
      modality: 'timed',
      unilateral: 0,
      supports_external_load: 0,
      notes: null,
      superset_group: null,
      progression_mode: 'none',
      progression_increment: null,
      progression_min_reps: null,
      progression_max_reps: null,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
      deleted_at: null,
      sets: [
        {
          id: 'set_1',
          exercise_id: 'ex_1',
          set_number: 1,
          active_seconds: 60,
          rest_seconds: 30,
          target_reps_min: null,
          target_reps_max: null,
          target_load: null,
          target_duration_seconds: 60,
          target_distance: null,
          target_pace: null,
          created_at: '2026-12-01T00:00:00.000Z',
          updated_at: '2026-12-01T00:00:00.000Z',
          deleted_at: null,
        },
        {
          id: 'set_2',
          exercise_id: 'ex_1',
          set_number: 2,
          active_seconds: 45,
          rest_seconds: 30,
          target_reps_min: null,
          target_reps_max: null,
          target_load: null,
          target_duration_seconds: 45,
          target_distance: null,
          target_pace: null,
          created_at: '2026-12-01T00:00:00.000Z',
          updated_at: '2026-12-01T00:00:00.000Z',
          deleted_at: null,
        },
      ],
    };
    const sets = buildInitialLiveSetsForExercise(ex, 'lb');
    expect(sets).toHaveLength(2);
    expect(sets[0]).toMatchObject({
      setNumber: 1,
      durationSeconds: 60,
      weightUnit: 'lb',
      reps: 0,
      weight: 0,
    });
    expect(sets[1]).toMatchObject({ setNumber: 2, durationSeconds: 45, weightUnit: 'lb' });

    // A template load has no stored unit, so the entered number is kept, never converted.
    const weighted: RoutineExerciseWithSets = {
      ...ex,
      modality: 'weighted_strength',
      sets: [{ ...ex.sets[0], target_load: 62.5 }],
    };
    for (const unit of ['kg', 'lb'] as const) {
      expect(buildInitialLiveSetsForExercise(weighted, unit)).toMatchObject([
        { weight: 62.5, weightUnit: unit },
      ]);
    }
  });
});

describe('Effective-dated habit growth and nutrition goal fidelity (P19, P25, S12)', () => {
  it('evaluates historical habit streaks using effective-dated targets and rest days (P19)', () => {
    // Habit started with target=1 on Mon/Wed/Fri (weekdays 1,3,5); raised to target=5 on 2026-12-15
    const ruleHistory = JSON.stringify([
      { effective_from_date: '2026-12-01', target_per_day: 1, weekdays: [1, 3, 5] },
      { effective_from_date: '2026-12-15', target_per_day: 5, weekdays: [1, 2, 3, 4, 5] },
    ]);
    const habit: Habit = {
      id: 'habit_1',
      name: 'Stretch',
      target_per_day: 5,
      reminder_time: null,
      category: 'morning',
      icon: 'check-circle',
      color: '#227C55',
      rule_history: ruleHistory,
      project_id: null,
      goal_id: null,
      status: 'active',
      unit: 'min',
      created_at: '2026-12-01T08:00:00.000Z',
      updated_at: '2026-12-15T08:00:00.000Z',
      deleted_at: null,
    };
    // 2026-12-11 (Fri) = 1, 2026-12-14 (Mon) = 1, 2026-12-15 (Tue) = 5; Sat/Sun were rest days
    const completions = {
      '2026-12-11': 1,
      '2026-12-14': 1,
      '2026-12-15': 5,
    };
    const plant = computeHabitPlantState(habit, completions, '2026-12-15', 5, 'monstera');
    expect(plant.streak).toBe(3);
    expect(plant.completedDays).toBe(3);
  });

  it('preserves valid low-calorie (900 kcal) and zero-macro goals without silent flooring/substitution (P25)', () => {
    const entries: CalorieEntry[] = [];
    const table = computeCulinaryTableState(
      entries,
      { calories: 900, protein: 0, carbs: 0, fats: 0 },
      0,
      8,
    );
    expect(table.calorieGoal).toBe(900);
    expect(table.vessels.protein.goalGrams).toBe(0);
    expect(table.vessels.carbs.goalGrams).toBe(0);
    expect(table.vessels.fats.goalGrams).toBe(0);
  });

  it('partitions monument completions cleanly before sorting (S12)', () => {
    const todos: Todo[] = [
      {
        id: 't1',
        title: 'Yesterday done',
        notes: null,
        completed: 1,
        due_date: null,
        priority: 'normal',
        sort_order: 0,
        recurrence: null,
        recurrence_id: null,
        project_id: null,
        goal_id: null,
        completed_at: '2026-12-14T10:00:00.000Z',
        created_at: '2026-12-14T08:00:00.000Z',
        updated_at: '2026-12-14T10:00:00.000Z',
        deleted_at: null,
      },
      {
        id: 't2',
        title: 'Today done',
        notes: null,
        completed: 1,
        due_date: null,
        priority: 'urgent',
        sort_order: 1,
        recurrence: null,
        recurrence_id: null,
        project_id: null,
        goal_id: null,
        completed_at: '2026-12-15T09:00:00.000Z',
        created_at: '2026-12-15T08:00:00.000Z',
        updated_at: '2026-12-15T09:00:00.000Z',
        deleted_at: null,
      },
    ];
    const monument = computeMonumentState(todos, '2026-12-15', null);
    expect(monument.completedCount).toBe(1);
    expect(monument.pieces[0]?.todoId).toBe('t2');
    expect(monument.horizonPeaks.length).toBeGreaterThanOrEqual(1);
  });
});
