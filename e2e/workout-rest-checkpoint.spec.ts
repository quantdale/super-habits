import { test, expect } from './fixtures';
import { goToTab, sectionTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { switchSection } from './helpers/oracles';

/**
 * Live workout rest timer durability across studio navigation on V2
 * (`EnergyArenaScreen` + `RebootSessionProvider`).
 *
 * Completing a set starts the wall-clock-anchored rest timer using the set's
 * prescribed `rest_seconds`. Extending it with `+15s` advances `workoutRestEndMs`
 * directly, survives studio tab switches without reverting to the prescribed
 * duration, and skipping clears the rest bar without unchecking completed sets.
 */

const WORKOUT_PANEL = '#sh-section-panel-workout';
const ROUTINE = 'Rest Checkpoint Day';
const REST_SECONDS = 90;

function parseRestClockSeconds(text: string): number {
  const match = /REST\s+(\d+):(\d+)/.exec(text);
  if (!match) return -1;
  return Number(match[1]) * 60 + Number(match[2]);
}

test.describe('Workout rest adjustment durability', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTab(page, 'workout');
    await clearDatabase(page);
  });

  test('rest timer starts from prescribed rest_seconds, extends via +15s, survives tab switches, and skips cleanly', async ({
    page,
  }) => {
    const ts = '2026-10-18T09:00:00.000Z';
    await runSql(
      page,
      `INSERT INTO workout_routines (id, name, created_at, updated_at, deleted_at)
       VALUES ('wrk_rest_checkpoint', '${ROUTINE}', '${ts}', '${ts}', NULL);
       INSERT INTO routine_exercises
         (id, routine_id, name, sort_order, modality, supports_external_load, created_at, updated_at, deleted_at)
       VALUES ('ex_rest_checkpoint', 'wrk_rest_checkpoint', 'Press', 0, 'weighted_strength', 1, '${ts}', '${ts}', NULL);
       INSERT INTO routine_exercise_sets
         (id, exercise_id, set_number, target_load, target_reps_min, active_seconds, rest_seconds, created_at, updated_at, deleted_at)
       VALUES ('eset_rest_checkpoint_1', 'ex_rest_checkpoint', 1, 50, 8, 30, ${REST_SECONDS}, '${ts}', '${ts}', NULL),
              ('eset_rest_checkpoint_2', 'ex_rest_checkpoint', 2, 50, 8, 30, ${REST_SECONDS}, '${ts}', '${ts}', NULL);`,
    );
    await returnToApp(page);
    await goToTab(page, 'workout');

    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();

    // Completing set 1 starts the prescribed 01:30 rest timer.
    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
    const restLabel = panel.getByText(/^REST \d\d:\d\d$/);
    await expect(restLabel).toBeVisible();
    const initialSec = parseRestClockSeconds((await restLabel.textContent()) ?? '');
    expect(initialSec).toBeGreaterThanOrEqual(87);
    expect(initialSec).toBeLessThanOrEqual(90);

    // Two +15s presses extend the rest timer above the prescribed 90s (~02:00).
    const addRest = panel.getByRole('button', { name: 'Add 15 seconds rest', exact: true });
    await addRest.click();
    await addRest.click();
    const extendedSec = parseRestClockSeconds((await restLabel.textContent()) ?? '');
    expect(extendedSec).toBeGreaterThanOrEqual(115);
    expect(extendedSec).toBeLessThanOrEqual(120);

    // Switching studio tabs preserves the extended rest timer (never resets to 90s or 0).
    await switchSection(page, 'todos');
    await sectionTab(page, 'Workout').click();
    await expect(restLabel).toBeVisible({ timeout: 15_000 });
    const afterSwitchSec = parseRestClockSeconds((await restLabel.textContent()) ?? '');
    expect(afterSwitchSec).toBeGreaterThan(REST_SECONDS + 10);

    // Skip clears the rest bar while leaving set 1 checked.
    await panel.getByRole('button', { name: 'Skip rest timer', exact: true }).click();
    await expect(restLabel).toHaveCount(0);
    await expect(panel.getByText('1/2', { exact: true })).toBeVisible();

    await panel.getByRole('button', { name: 'Complete set 2', exact: true }).click();
    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();

    expect(
      await queryRows(
        page,
        'SELECT set_number, completed FROM workout_session_sets ORDER BY set_number ASC',
      ),
    ).toEqual([
      { set_number: 1, completed: 1 },
      { set_number: 2, completed: 1 },
    ]);
  });
});
