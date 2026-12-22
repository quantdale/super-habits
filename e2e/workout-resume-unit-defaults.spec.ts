import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';

/**
 * In-progress workout weight-unit stability on live V2 (`EnergyArenaScreen` +
 * `RebootSessionProvider` + `SettingsWorkoutSection`).
 *
 * 1. A session started while the weight preference is `kg` captures `weightUnit: 'kg'`
 *    on its live set rows (and any set added via `+ Set`). Changing the Settings
 *    `Training weight unit` to `lb` while that session is active must NOT relabel
 *    the in-flight `kg` sets as `lb` when saved.
 *    The heading, volume and finish summary keep `kg` too, so what is shown is what is saved.
 * 2. Starting a fresh session AFTER the preference changed to `lb` uses `lb`
 *    (`WEIGHT (LB)`) and logs `weight_unit: 'lb'` without altering historical
 *    `kg` rows.
 */

const WORKOUT_PANEL = '#sh-section-panel-workout';
const ROUTINE = 'Unit Resume Day';

async function seedRoutine(page: Page) {
  const ts = '2026-10-18T09:00:00.000Z';
  await runSql(
    page,
    `INSERT INTO workout_routines (id, name, created_at, updated_at, deleted_at)
     VALUES ('wrk_unit_resume', '${ROUTINE}', '${ts}', '${ts}', NULL);
     INSERT INTO routine_exercises
       (id, routine_id, name, sort_order, modality, supports_external_load, created_at, updated_at, deleted_at)
     VALUES ('ex_unit_resume', 'wrk_unit_resume', 'Press', 0, 'weighted_strength', 1, '${ts}', '${ts}', NULL);
     INSERT INTO routine_exercise_sets
       (id, exercise_id, set_number, target_load, target_reps_min, active_seconds, rest_seconds, created_at, updated_at, deleted_at)
     VALUES ('eset_unit_resume_1', 'ex_unit_resume', 1, 100, 8, 30, 60, '${ts}', '${ts}', NULL);`,
  );
}

test.describe('Workout active-session weight-unit defaults', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTab(page, 'workout');
    await clearDatabase(page);
  });

  test('a live kg session keeps kg on its sets and added rows even if Settings changes to lb before finish', async ({
    page,
  }) => {
    await seedRoutine(page);
    await returnToApp(page);
    await goToTab(page, 'workout');

    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();
    await expect(panel.getByText('WEIGHT (KG)', { exact: true })).toBeVisible();
    await expect(panel.getByText('100', { exact: true })).toBeVisible();

    // Complete set 1 in kg.
    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
    await expect(panel.getByText('1/1', { exact: true })).toBeVisible();

    // Flip Training weight unit to lb via Settings while the live session is active.
    await page.getByRole('button', { name: 'Open settings', exact: true }).click();
    const settingsPanel = page.locator('#sh-section-panel-settings');
    await expect(settingsPanel.getByText('Training preferences', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await settingsPanel
      .getByRole('button', { name: 'Training weight unit lb', exact: true })
      .click();
    await expect(
      settingsPanel.getByText('Training weight unit set to lb. Existing logs stay unchanged.', {
        exact: true,
      }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close settings', exact: true }).click();

    // The running session still reads as kg.
    await expect(panel.getByText('WEIGHT (KG)', { exact: true })).toBeVisible();
    await expect(panel.getByText('WEIGHT (LB)', { exact: true })).toHaveCount(0);
    await expect(panel.getByText(/^[\d,]+ kg$/)).toBeVisible();

    // Add set 2 to the same active session: inherits last.weightUnit ('kg') and 100.
    await panel.getByRole('button', { name: '+ Set', exact: true }).click();
    await panel.getByRole('button', { name: 'Complete set 2', exact: true }).click();
    await expect(panel.getByText('2/2', { exact: true })).toBeVisible();

    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await expect(page.getByText(/^2 sets completed • [\d,]+ kg moved in /)).toBeVisible();
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();

    // Both sets started in the kg session must persist as kg (never relabeled as lb).
    const firstLogged = await queryRows(
      page,
      `SELECT set_number, weight, weight_unit, completed
         FROM workout_session_sets
        ORDER BY set_number ASC`,
    );
    expect(firstLogged).toEqual([
      { set_number: 1, weight: 100, weight_unit: 'kg', completed: 1 },
      { set_number: 2, weight: 100, weight_unit: 'kg', completed: 1 },
    ]);

    // A fresh session started after the preference flip uses lb without mutating past kg logs.
    await returnToApp(page);
    await goToTab(page, 'workout');
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();
    await expect(panel.getByText('WEIGHT (LB)', { exact: true })).toBeVisible();
    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();

    const unitsByLog = await queryRows(
      page,
      `SELECT weight_unit, COUNT(*) AS n
         FROM workout_session_sets
        WHERE completed = 1
        GROUP BY weight_unit
        ORDER BY weight_unit ASC`,
    );
    expect(unitsByLog).toEqual([
      { weight_unit: 'kg', n: 2 },
      { weight_unit: 'lb', n: 1 },
    ]);
  });
});
