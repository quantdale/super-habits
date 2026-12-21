import { test, expect } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { fillRoutineName } from './helpers/forms';

/**
 * Workout validation and numeric boundary honesty on live V2 (`EnergyArenaScreen`).
 *
 * V2 Living Sanctuary retired the legacy standalone body-weight logging modal
 * while retaining `body_weight_entries` in SQLite/Portable Backup. This spec
 * pins the live Workout Arena validation contracts on web (never silently
 * swallowed by RN-Web's no-op `Alert.alert`):
 *
 * 1. Empty / whitespace-only routine name is refused (`Save Routine` disabled,
 *    dialog stays open, zero rows written).
 * 2. Out-of-range routine or exercise names (>100 chars, rejected by
 *    `validateRoutineName` / `validateExerciseName`) surface a visible
 *    `role="alert"` inline message without dismissing the dialog or creating
 *    partial rows.
 * 3. Live set steppers clamp weight and reps at 0 (never negative) and persist
 *    exact 2.5 decimal increments.
 * 4. Existing stored `body_weight_entries` rows remain intact across Workout
 *    Arena usage and reloads.
 */

const WORKOUT_PANEL = '#sh-section-panel-workout';

test.describe('Workout input & weight boundary validation', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'workout');
    await clearDatabase(page);
    await goToTab(page, 'workout');
  });

  test('refuses whitespace-only routine name instead of silently saving', async ({ page }) => {
    await fillRoutineName(page, '   ');
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });
    const saveBtn = dialog.getByRole('button', { name: 'Save Routine', exact: true });

    await expect(saveBtn).toBeDisabled();
    await saveBtn.click({ force: true });
    await expect(dialog).toBeVisible();

    const rows = await queryRows(
      page,
      'SELECT COUNT(*) AS n FROM workout_routines WHERE deleted_at IS NULL',
    );
    expect(Number(rows[0]?.n)).toBe(0);
  });

  test('reports over-length routine and exercise names via accessible alert without closing', async ({
    page,
  }) => {
    const overlongRoutine = 'R'.repeat(105);
    await fillRoutineName(page, overlongRoutine);
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });
    await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();

    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('alert')).toContainText(/100 characters/i);

    // Fix routine name, inject over-length exercise name (>100 chars): must
    // reject before writing any routine row.
    await dialog.getByPlaceholder('e.g. Push Day Sculpt', { exact: true }).fill('Valid Routine');
    await dialog
      .getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', { exact: true })
      .fill('E'.repeat(105));
    await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();

    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('alert')).toContainText(/100 characters/i);

    const routines = await queryRows(
      page,
      'SELECT COUNT(*) AS n FROM workout_routines WHERE deleted_at IS NULL',
    );
    expect(Number(routines[0]?.n)).toBe(0);
    const exercises = await queryRows(
      page,
      'SELECT COUNT(*) AS n FROM routine_exercises WHERE deleted_at IS NULL',
    );
    expect(Number(exercises[0]?.n)).toBe(0);
  });

  test('clamps live set weight at zero, preserves 2.5 decimal steps, and leaves stored body_weight_entries intact', async ({
    page,
  }) => {
    await runSql(
      page,
      `INSERT INTO body_weight_entries (id, measured_on, measured_at, weight, unit, note, created_at, updated_at, deleted_at)
       VALUES ('bw_e2e_keep', '2026-10-18', '2026-10-18T07:00:00.000Z', 62.5, 'kg', 'Morning check-in',
               '2026-10-18T07:00:00.000Z', '2026-10-18T07:00:00.000Z', NULL);
       INSERT INTO workout_routines (id, name, created_at, updated_at, deleted_at)
       VALUES ('wrk_bw_val', 'Precision Load', '2026-10-18T09:00:00.000Z', '2026-10-18T09:00:00.000Z', NULL);
       INSERT INTO routine_exercises (id, routine_id, name, sort_order, modality, supports_external_load, created_at, updated_at, deleted_at)
       VALUES ('ex_bw_val', 'wrk_bw_val', 'Barbell Bench Press', 0, 'weighted_strength', 1,
               '2026-10-18T09:00:00.000Z', '2026-10-18T09:00:00.000Z', NULL);
       INSERT INTO routine_exercise_sets (id, exercise_id, set_number, target_load, target_reps_min, active_seconds, rest_seconds, created_at, updated_at, deleted_at)
       VALUES ('eset_bw_val_1', 'ex_bw_val', 1, 2.5, 1, 30, 60,
               '2026-10-18T09:00:00.000Z', '2026-10-18T09:00:00.000Z', NULL);`,
    );
    await returnToApp(page);
    await goToTab(page, 'workout');

    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();

    // Decreasing from 2.5 twice clamps at 0 (never -2.5), then +2.5 restores 2.5.
    const decWeight = panel.getByRole('button', { name: 'Decrease weight for set 1', exact: true });
    const incWeight = panel.getByRole('button', { name: 'Increase weight for set 1', exact: true });
    await decWeight.click();
    await decWeight.click();
    await expect(panel.getByText('-2.5', { exact: true })).toHaveCount(0);
    await incWeight.click();
    await expect(panel.getByText('2.5', { exact: true })).toBeVisible();

    // Decreasing reps from 1 twice clamps at 0, then +1 restores 1.
    const decReps = panel.getByRole('button', { name: 'Decrease reps for set 1', exact: true });
    const incReps = panel.getByRole('button', { name: 'Increase reps for set 1', exact: true });
    await decReps.click();
    await decReps.click();
    await expect(panel.getByText('-1', { exact: true })).toHaveCount(0);
    await incReps.click();

    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();

    expect(
      await queryRows(
        page,
        'SELECT weight, reps, weight_unit, completed FROM workout_session_sets ORDER BY set_number ASC',
      ),
    ).toEqual([{ weight: 2.5, reps: 1, weight_unit: 'kg', completed: 1 }]);

    // Existing stored body_weight_entries remain intact (non-destructive).
    expect(
      await queryRows(
        page,
        'SELECT weight, unit FROM body_weight_entries WHERE deleted_at IS NULL',
      ),
    ).toEqual([{ weight: 62.5, unit: 'kg' }]);
  });
});
