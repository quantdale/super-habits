import { describe, expect, it, vi } from 'vitest';
import { freshDatabase, type TestDatabase } from './helpers/db';
import type {
  DraftAddTodoToDailyPlan,
  DraftLogCalorieEntry,
  DraftLogHabit,
} from '@/features/command/types';

/**
 * Implicit-day commands must never commit to a day the reviewer did not see.
 *
 * `log_habit`, `log_calorie_entry`, and `add_todo_to_daily_plan` fill "today"
 * at REVIEW time (`prepareCommandReview` → `toDateKey(now)`), but the executor
 * recomputed `toDateKey()` at CONFIRM time. A review opened at 23:59 and
 * confirmed at 00:01 therefore wrote to the NEXT local day — a Habit ticked on
 * a day whose "Current" count the preview never showed, a Todo added to
 * tomorrow's plan after the preview said "Plan date: <yesterday>", and calories
 * filed under a day the "Consumed on" row never displayed. Nothing warned.
 *
 * The review-staleness contract for this is refusal, not silent re-targeting:
 * the same review offers the user no visible day to move away from, and the
 * Habit/Workout commands already refuse an explicit date that is not today. So
 * a review stamped on an earlier local day resolves to `needs_input` with a
 * "review again" message, the executor refuses the stale draft as a
 * validation error (defense in depth for callers that skip the re-review), and
 * a re-review on the new day previews and commits the new day. Both halves are
 * pinned here; the day each write lands on is read back from real SQLite.
 *
 * `log_workout_routine` is deliberately absent: its write is the confirm
 * instant's timestamp (`completeRoutine`), its preview commits to nothing but
 * "Current local context", and it has no implicit date key to drift.
 */

const BEFORE_MIDNIGHT = new Date(2026, 7, 14, 23, 59, 0, 0);
const AFTER_MIDNIGHT = new Date(2026, 7, 15, 0, 1, 0, 0);
const REVIEWED_DATE_KEY = '2026-08-14';
const NEXT_DATE_KEY = '2026-08-15';

function freezeAt(at: Date): void {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(at);
}

function habitDraft(): DraftLogHabit {
  return {
    kind: 'log_habit',
    rawText: 'add one to Drink water',
    parserKind: 'model_proxy',
    parserVersion: 'edge-test',
    confidence: 0.9,
    status: 'ready',
    warnings: [],
    missingFields: [],
    fields: { habitName: 'Drink water', dateKey: null },
  };
}

function calorieDraft(): DraftLogCalorieEntry {
  return {
    kind: 'log_calorie_entry',
    rawText: 'ate eggs 300 calories',
    parserKind: 'model_proxy',
    parserVersion: 'edge-test',
    confidence: 0.9,
    status: 'ready',
    warnings: [],
    missingFields: [],
    fields: {
      foodName: 'eggs',
      calories: 300,
      protein: null,
      carbs: null,
      fats: null,
      fiber: null,
      mealType: 'breakfast',
      consumedOn: null,
    },
  };
}

function dailyPlanDraft(): DraftAddTodoToDailyPlan {
  return {
    kind: 'add_todo_to_daily_plan',
    rawText: 'add Buy groceries to my plan',
    parserKind: 'model_proxy',
    parserVersion: 'edge-test',
    confidence: 0.9,
    status: 'ready',
    warnings: [],
    missingFields: [],
    fields: { todoTitle: 'Buy groceries', dateKey: null },
  };
}

async function close(db: TestDatabase): Promise<void> {
  await db.closeAsync();
}

describe('implicit-day commands across local midnight', () => {
  it('refuses a Habit log reviewed before midnight and commits only after a new review', async () => {
    const db = await freshDatabase();
    try {
      const review = await import('@/features/command/command.review');
      const executor = await import('@/features/command/command.executor');
      const habits = await import('@/features/habits/habits.data');

      freezeAt(BEFORE_MIDNIGHT);
      // Created on the reviewed day so the Habit's schedule rule is active for
      // it (a rule effective a later day would make the preview a rest day).
      const habitId = await habits.addHabit('Drink water', 1, 'anytime');

      const first = await review.prepareCommandReview(habitDraft());
      expect(first.status).toBe('ready');
      expect(first.preview.rows).toContainEqual({ label: 'Date', value: REVIEWED_DATE_KEY });

      // The user reads the preview at 23:59 and confirms at 00:01: the client
      // re-reviews the same draft before executing it.
      vi.setSystemTime(AFTER_MIDNIGHT);
      const stale = await review.prepareCommandReview(first.draft);
      expect(stale.status).toBe('needs_input');
      expect(stale.draft.kind).toBe('log_habit');
      if (stale.draft.kind !== 'log_habit') throw new Error('expected a Habit draft');
      expect(stale.draft.fields.dateKey).toBeNull();
      expect(stale.missingFields.map((missing) => missing.message)).toContainEqual(
        expect.stringContaining(REVIEWED_DATE_KEY),
      );
      expect(stale.missingFields.map((missing) => missing.message)).toContainEqual(
        expect.stringContaining(NEXT_DATE_KEY),
      );

      // Defense in depth: a caller that skips the re-review is refused too.
      const bypass = await executor.executeDraftAction(first.draft, {
        executionToken: first.executionToken,
        resolvedEntityId: first.resolvedEntityId,
      });
      expect(bypass).toMatchObject({ outcome: 'validation_error' });

      // Neither day was written: the refused confirm writes nothing at all.
      expect(
        await db.getAllAsync<{ date_key: string }>(
          'SELECT date_key FROM habit_completions WHERE habit_id = ?',
          [habitId],
        ),
      ).toEqual([]);

      // A re-review on the new day previews the new day and commits it.
      const fresh = await review.prepareCommandReview(stale.draft);
      expect(fresh.status).toBe('ready');
      expect(fresh.preview.rows).toContainEqual({ label: 'Date', value: NEXT_DATE_KEY });
      const logged = await executor.executeDraftAction(fresh.draft, {
        executionToken: fresh.executionToken,
        resolvedEntityId: fresh.resolvedEntityId,
      });
      expect(logged).toMatchObject({ outcome: 'success', kind: 'log_habit' });
      expect(
        await db.getAllAsync<{ date_key: string; count: number }>(
          'SELECT date_key, count FROM habit_completions WHERE habit_id = ?',
          [habitId],
        ),
      ).toEqual([{ date_key: NEXT_DATE_KEY, count: 1 }]);
    } finally {
      vi.useRealTimers();
      await close(db);
    }
  });

  it('refuses stale calorie and daily-plan reviews instead of writing to the next day', async () => {
    const db = await freshDatabase();
    try {
      const review = await import('@/features/command/command.review');
      const executor = await import('@/features/command/command.executor');
      const todos = await import('@/features/todos/todos.data');

      freezeAt(BEFORE_MIDNIGHT);
      const todoId = await todos.addTodo({ title: 'Buy groceries' });

      const calorie = await review.prepareCommandReview(calorieDraft());
      expect(calorie.status).toBe('ready');
      expect(calorie.preview.rows).toContainEqual({
        label: 'Consumed on',
        value: REVIEWED_DATE_KEY,
      });

      const plan = await review.prepareCommandReview(dailyPlanDraft());
      expect(plan.status).toBe('ready');
      expect(plan.preview.rows).toContainEqual({ label: 'Plan date', value: REVIEWED_DATE_KEY });

      vi.setSystemTime(AFTER_MIDNIGHT);
      const staleCalorie = await review.prepareCommandReview(calorie.draft);
      const stalePlan = await review.prepareCommandReview(plan.draft);
      expect(staleCalorie.status).toBe('needs_input');
      expect(stalePlan.status).toBe('needs_input');
      if (staleCalorie.draft.kind !== 'log_calorie_entry') {
        throw new Error('expected a calorie draft');
      }
      if (stalePlan.draft.kind !== 'add_todo_to_daily_plan') {
        throw new Error('expected a daily-plan draft');
      }
      expect(staleCalorie.draft.fields.consumedOn).toBeNull();
      expect(stalePlan.draft.fields.dateKey).toBeNull();

      const bypassCalorie = await executor.executeDraftAction(calorie.draft, {
        executionToken: calorie.executionToken,
      });
      const bypassPlan = await executor.executeDraftAction(plan.draft, {
        executionToken: plan.executionToken,
        resolvedEntityId: plan.resolvedEntityId,
      });
      expect(bypassCalorie).toMatchObject({ outcome: 'validation_error' });
      expect(bypassPlan).toMatchObject({ outcome: 'validation_error' });

      expect(
        await db.getAllAsync<{ consumed_on: string }>(
          'SELECT consumed_on FROM calorie_entries WHERE food_name = ?',
          ['eggs'],
        ),
      ).toEqual([]);
      expect(await db.getFirstAsync('SELECT COUNT(*) AS count FROM daily_plans')).toEqual({
        count: 0,
      });

      // Re-reviewing on the new day previews — and commits — the new day.
      const freshCalorie = await review.prepareCommandReview(staleCalorie.draft);
      const freshPlan = await review.prepareCommandReview(stalePlan.draft);
      expect(freshCalorie.preview.rows).toContainEqual({
        label: 'Consumed on',
        value: NEXT_DATE_KEY,
      });
      expect(freshPlan.preview.rows).toContainEqual({ label: 'Plan date', value: NEXT_DATE_KEY });

      const calorieResult = await executor.executeDraftAction(freshCalorie.draft, {
        executionToken: freshCalorie.executionToken,
      });
      const planResult = await executor.executeDraftAction(freshPlan.draft, {
        executionToken: freshPlan.executionToken,
        resolvedEntityId: freshPlan.resolvedEntityId,
      });
      expect(calorieResult).toMatchObject({ outcome: 'success', kind: 'log_calorie_entry' });
      expect(planResult).toMatchObject({ outcome: 'success', kind: 'add_todo_to_daily_plan' });

      expect(
        await db.getAllAsync<{ consumed_on: string }>(
          'SELECT consumed_on FROM calorie_entries WHERE food_name = ?',
          ['eggs'],
        ),
      ).toEqual([{ consumed_on: NEXT_DATE_KEY }]);
      expect(
        await db.getAllAsync<{ date_key: string; top_todo_ids: string }>(
          'SELECT date_key, top_todo_ids FROM daily_plans WHERE deleted_at IS NULL',
        ),
      ).toEqual([{ date_key: NEXT_DATE_KEY, top_todo_ids: JSON.stringify([todoId]) }]);
    } finally {
      vi.useRealTimers();
      await close(db);
    }
  });

  it('keeps an explicit date pinned: midnight does not refuse or re-target it', async () => {
    const db = await freshDatabase();
    try {
      const review = await import('@/features/command/command.review');
      const executor = await import('@/features/command/command.executor');

      freezeAt(BEFORE_MIDNIGHT);
      const explicit = await review.prepareCommandReview({
        ...calorieDraft(),
        fields: { ...calorieDraft().fields, consumedOn: REVIEWED_DATE_KEY },
      });
      expect(explicit.status).toBe('ready');

      // Yesterday's lunch confirmed after midnight is still yesterday's lunch:
      // the user named the day, so the stale-review guard must not touch it.
      vi.setSystemTime(AFTER_MIDNIGHT);
      const reReview = await review.prepareCommandReview(explicit.draft);
      expect(reReview.status).toBe('ready');
      const result = await executor.executeDraftAction(reReview.draft, {
        executionToken: reReview.executionToken,
      });
      expect(result).toMatchObject({ outcome: 'success', kind: 'log_calorie_entry' });
      expect(
        await db.getAllAsync<{ consumed_on: string }>(
          'SELECT consumed_on FROM calorie_entries WHERE food_name = ?',
          ['eggs'],
        ),
      ).toEqual([{ consumed_on: REVIEWED_DATE_KEY }]);
    } finally {
      vi.useRealTimers();
      await close(db);
    }
  });
});
