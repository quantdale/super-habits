import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { sanitizeStepperInput, stepStepperValue } from '@/core/ui/stepperInput';
import { STARTER_WORKOUT_TEMPLATES } from '@/features/workout/starterTemplates';
import { BUILT_IN_EXERCISES, isBuiltInExerciseId } from '@/features/workout/exerciseCatalog';
import {
  getExerciseMedia,
  ILLUSTRATED_EXERCISE_IDS,
  listExerciseMediaEntries,
} from '@/features/workout/exerciseMediaRegistry';
import { recommendProgression } from '@/features/workout/workout.domain';
import {
  computePomodoroStreakFromHeatmapDays,
  planActiveTimerReconcile,
} from '@/features/pomodoro/pomodoro.domain';

describe('M2 Core Experience unit contracts', () => {
  describe('NumberStepperField / stepperInput decimal, comma & step support', () => {
    it('normalizes comma decimals and enforces maxDecimals and integer mode', () => {
      expect(sanitizeStepperInput('12,55', 100, { allowDecimal: true, maxDecimals: 1 })).toBe(
        '12.5',
      );
      expect(sanitizeStepperInput('1,5', 100, { allowDecimal: true, maxDecimals: 2 })).toBe('1.5');
      expect(sanitizeStepperInput('12.5', 100, { allowDecimal: false })).toBe('12');
      expect(sanitizeStepperInput('150', 100, { allowDecimal: false })).toBe('100');
    });

    it('steps decimal values without IEEE-754 drift and clamps bounds', () => {
      expect(stepStepperValue('1.0', 0.5, { allowDecimal: true, min: 0.5, max: 10 })).toBe('1.5');
      expect(stepStepperValue('0.1', 0.2, { allowDecimal: true, min: 0, max: 5 })).toBe('0.3');
      expect(stepStepperValue('50', -25, { allowDecimal: false, min: 0, max: 500 })).toBe('25');
      expect(stepStepperValue('0', -25, { allowDecimal: false, min: 0, max: 500 })).toBe('0');
    });
  });

  describe('Workout starter templates & exercise media registry', () => {
    it('defines 3 starter template packs whose exercises all map to canonical built-in IDs', () => {
      expect(STARTER_WORKOUT_TEMPLATES).toHaveLength(3);
      const ids = STARTER_WORKOUT_TEMPLATES.map((t) => t.id).sort();
      expect(ids).toEqual(['full_body', 'ppl', 'upper_lower']);
      for (const pack of STARTER_WORKOUT_TEMPLATES) {
        expect(pack.routines.length).toBeGreaterThan(0);
        for (const routine of pack.routines) {
          expect(routine.exercises.length).toBeGreaterThan(0);
          for (const ex of routine.exercises) {
            expect(isBuiltInExerciseId(ex.catalogExerciseId)).toBe(true);
            // Every starter template exercise has an illustrated diagram
            expect(getExerciseMedia(ex.catalogExerciseId)).not.toBeNull();
          }
        }
      }
    });

    it('registers 36 core built-in exercises, leaves 7 built-ins + custom unillustrated, and keeps zero-404 manifest parity', () => {
      expect(ILLUSTRATED_EXERCISE_IDS).toHaveLength(36);
      expect(listExerciseMediaEntries()).toHaveLength(36);
      for (const id of ILLUSTRATED_EXERCISE_IDS) {
        expect(isBuiltInExerciseId(id)).toBe(true);
        const media = getExerciseMedia(id);
        expect(media?.techniqueCues.length).toBeGreaterThanOrEqual(2);
        if (media?.uri) {
          const diskPath = path.join(process.cwd(), 'public', media.uri.replace(/^\//, ''));
          expect(fs.existsSync(diskPath)).toBe(true);
        }
      }
      const unillustratedBuiltIns = BUILT_IN_EXERCISES.filter((e) => !getExerciseMedia(e.id));
      expect(unillustratedBuiltIns).toHaveLength(7);
      expect(getExerciseMedia('custom_exercise_123')).toBeNull();
      expect(getExerciseMedia(null)).toBeNull();

      const manifest = JSON.parse(
        fs.readFileSync(path.join(process.cwd(), 'assets', 'asset-manifest.json'), 'utf8'),
      ) as {
        generationBudgetCeiling: number;
        totalGenerationsUsed: number;
        illustrations: { id: string; status: string; publicPath: string | null }[];
        exercises: { id: string; status: string; publicPath: string | null }[];
      };
      expect(manifest.totalGenerationsUsed).toBeLessThanOrEqual(manifest.generationBudgetCeiling);
      expect(manifest.illustrations).toHaveLength(8);
      expect(manifest.exercises).toHaveLength(36);
      for (const item of [...manifest.illustrations, ...manifest.exercises]) {
        if (item.status === 'generated') {
          expect(item.publicPath).toBeTruthy();
          const diskPath = path.join(process.cwd(), 'public', item.publicPath!.replace(/^\//, ''));
          expect(fs.existsSync(diskPath)).toBe(true);
        }
      }
    });

    it('holds load/reps on double-progression when any working set missed the rep floor (RA-WRK-06)', () => {
      const suggestion = recommendProgression({
        mode: 'double',
        modality: 'weighted_strength',
        supportsExternalLoad: true,
        currentLoad: 80,
        increment: 2.5,
        minReps: 8,
        maxReps: 12,
        latestSets: [
          { completed: true, weight: 80, reps: 10 },
          { completed: true, weight: 80, reps: 7 },
        ],
      });
      expect(suggestion.action).toBe('hold');
      expect(suggestion.reasonCode).toBe('missed_prescription');
      expect(suggestion.nextLoad).toBe(80);
    });
  });

  describe('Focus Option A timer reconciliation & today-grace streak', () => {
    it('never auto-completes paused intents and marks expired running focus complete-unlogged (RA-FOC-01)', () => {
      const pausedPlan = planActiveTimerReconcile(
        {
          startedAtIso: '2026-10-17T10:00:00.000Z',
          mode: 'focus',
          totalSeconds: 1500,
          completedFocus: 0,
          notificationId: null,
          state: 'paused',
          pausedRemainingSeconds: 600,
        },
        false,
        Date.parse('2026-10-17T12:00:00.000Z'),
      );
      expect(pausedPlan.kind).toBe('interrupted');

      const expiredRunningPlan = planActiveTimerReconcile(
        {
          startedAtIso: '2026-10-17T10:00:00.000Z',
          mode: 'focus',
          totalSeconds: 1500,
          completedFocus: 0,
          notificationId: null,
          state: 'running',
          runningDeadlineIso: '2026-10-17T10:25:00.000Z',
        },
        false,
        Date.parse('2026-10-17T10:26:00.000Z'),
      );
      expect(expiredRunningPlan.kind).toBe('complete-unlogged');
    });

    it('preserves metadata, exact duration timestamps, and XP award on PomodoroScreen mount-recovery', () => {
      const screenSource = fs.readFileSync(
        path.join(process.cwd(), 'features', 'pomodoro', 'PomodoroScreen.tsx'),
        'utf8',
      );
      const branchStart = screenSource.indexOf("plan.kind === 'complete-unlogged'");
      expect(branchStart).toBeGreaterThan(-1);
      const branch = screenSource.slice(branchStart, branchStart + 1400);
      expect(branch).toContain('Date.parse(intent.startedAtIso) + intent.totalSeconds * 1000');
      expect(branch).toContain('linkedTodoId: intent.linkedTodoId');
      expect(branch).toContain('linkedHabitId: intent.linkedHabitId');
      expect(branch).toContain('persistCompletedFocusSession(');

      const helperStart = screenSource.indexOf('const persistCompletedFocusSession = useCallback');
      expect(helperStart).toBeGreaterThan(-1);
      const helper = screenSource.slice(helperStart, helperStart + 1400);
      expect(helper).toContain("claimAction('focus')");
      expect(helper).toContain('recordCompletedPomodoroSession(');
      expect(helper).toContain("recordAction('focus', result.id)");
    });

    it('preserves yesterday streak with today grace until end of today (RA-FOC-05)', () => {
      expect(
        computePomodoroStreakFromHeatmapDays([
          { dateKey: '2026-10-15', value: 1 },
          { dateKey: '2026-10-16', value: 1 },
          { dateKey: '2026-10-17', value: 0 },
        ]),
      ).toBe(2);
      expect(
        computePomodoroStreakFromHeatmapDays([
          { dateKey: '2026-10-15', value: 1 },
          { dateKey: '2026-10-16', value: 0 },
          { dateKey: '2026-10-17', value: 0 },
        ]),
      ).toBe(0);
    });
  });
});
