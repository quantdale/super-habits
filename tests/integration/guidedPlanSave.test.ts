import { expect, it } from 'vitest';
import { toDateKey } from '@/lib/time';
import { freshDatabase } from './helpers/db';

it('keeps newer notes, reflection, energy and completion when a stale guided flow saves', async () => {
  const db = await freshDatabase();
  try {
    const { upsertDailyPlan, completeDailyPlan } =
      await import('@/features/daily-plan/dailyPlan.data');
    const { buildGuidedPlanDraft, buildGuidedSaveUpdates } =
      await import('@/features/planning-hub/guidedPlanning.model');
    const dateKey = toDateKey();
    const stale = buildGuidedPlanDraft(await upsertDailyPlan(dateKey, { notes: 'Before' }));
    await upsertDailyPlan(dateKey, { notes: 'From the full editor' });
    const completed = await completeDailyPlan(dateKey, {
      reflection: 'Done for today',
      energyScore: 4,
    });
    expect(completed.completed_at).not.toBeNull();

    const saved = await upsertDailyPlan(
      dateKey,
      buildGuidedSaveUpdates({
        intention: 'Finish one thing',
        focusMinutesText: '45',
        selectedIds: stale.selectedIds,
      }),
    );
    expect(saved).toMatchObject({
      intention: 'Finish one thing',
      focus_target_minutes: 45,
      notes: 'From the full editor',
      reflection: 'Done for today',
      energy_score: 4,
      status: 'completed',
      completed_at: completed.completed_at,
    });
  } finally {
    await db.closeAsync();
  }
});
