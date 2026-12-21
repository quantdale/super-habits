import { test, expect } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows } from './helpers/dbHarness';

/**
 * Workout editor & live set stepper input reliability on V2 (`EnergyArenaScreen`).
 *
 * 1. Saving a routine clears the Routine Name and Description drafts so reopening
 *    cannot accidentally double-add the same routine, and Quick-add deduplicates
 *    repeated clicks of the same exercise chip.
 * 2. Rapid sequential typing into Routine Name, Description, Exercises, and
 *    Quick-add search retains every keystroke without clobbering.
 * 3. Rapid live-session stepper clicks (weight, reps, + Set) accumulate
 *    accurately and persist to SQLite `workout_session_sets` across reload.
 */

const WORKOUT_PANEL = '#sh-section-panel-workout';

test.describe('Workout editor input reliability', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'workout');
    await clearDatabase(page);
    await goToTab(page, 'workout');
  });

  test('clears builder name after save, prevents empty repeat save, and deduplicates quick-add chips', async ({
    page,
  }) => {
    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'New Routine', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });
    const nameInput = dialog.getByPlaceholder('e.g. Push Day Sculpt', { exact: true });
    const exInput = dialog.getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', {
      exact: true,
    });
    const quickSearch = dialog.getByPlaceholder('Quick-add from 256 exercises...', { exact: true });

    await nameInput.fill('Dedup Routine');
    await exInput.fill('Barbell Bench Press');
    await quickSearch.fill('Barbell Back Squat');

    // Click the matching quick-add chip twice: it must appear only once in the list.
    const chip = dialog.getByText('Barbell Back Squat', { exact: true }).first();
    await expect(chip).toBeVisible();
    await chip.click();
    await chip.click();
    await expect(exInput).toHaveValue('Barbell Bench Press, Barbell Back Squat');

    await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });
    await expect(panel.getByText('Dedup Routine', { exact: true }).first()).toBeVisible();

    // Reopening shows a cleared name field and disabled Save Routine so repeat
    // submit cannot write a duplicate routine.
    await panel.getByRole('button', { name: 'New Routine', exact: true }).click();
    await expect(nameInput).toHaveValue('');
    await expect(dialog.getByRole('button', { name: 'Save Routine', exact: true })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();

    expect(
      await queryRows(
        page,
        `SELECT name FROM routine_exercises WHERE deleted_at IS NULL ORDER BY sort_order ASC`,
      ),
    ).toEqual([{ name: 'Barbell Bench Press' }, { name: 'Barbell Back Squat' }]);
  });

  test('keeps rapid keystrokes across all Create Routine fields without clobbering', async ({
    page,
  }) => {
    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'New Routine', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });

    const nameInput = dialog.getByPlaceholder('e.g. Push Day Sculpt', { exact: true });
    const descInput = dialog.getByPlaceholder('Chest, shoulders, triceps power', { exact: true });
    const exInput = dialog.getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', {
      exact: true,
    });

    await nameInput.pressSequentially('Rapid Upper 42', { delay: 40 });
    await descInput.pressSequentially('Bench + row focus', { delay: 30 });
    await exInput.fill('');
    await exInput.pressSequentially('Barbell Bench Press, Barbell Row', { delay: 25 });

    await expect(nameInput).toHaveValue('Rapid Upper 42');
    await expect(descInput).toHaveValue('Bench + row focus');
    await expect(exInput).toHaveValue('Barbell Bench Press, Barbell Row');

    await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });

    const saved = await queryRows(
      page,
      `SELECT name, description FROM workout_routines WHERE deleted_at IS NULL`,
    );
    expect(saved).toEqual([{ name: 'Rapid Upper 42', description: 'Bench + row focus' }]);
  });

  test('accumulates rapid live-session stepper clicks and persists exact set values across reload', async ({
    page,
  }) => {
    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'New Routine', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });
    await dialog.getByPlaceholder('e.g. Push Day Sculpt', { exact: true }).fill('Rapid Steppers');
    await dialog
      .getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', { exact: true })
      .fill('Barbell Bench Press');
    await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });

    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();
    await expect(panel.getByText('LIVE SESSION', { exact: true })).toBeVisible({ timeout: 15_000 });

    // Default set 1 starts at 20 kg x 10 reps. Tap +2.5 four times (-> 30) and +1 twice (-> 12).
    const incWeight = panel.getByRole('button', { name: 'Increase weight for set 1', exact: true });
    const incReps = panel.getByRole('button', { name: 'Increase reps for set 1', exact: true });
    for (let i = 0; i < 4; i += 1) {
      await incWeight.click();
    }
    for (let i = 0; i < 2; i += 1) {
      await incReps.click();
    }
    await expect(panel.getByText('30', { exact: true })).toBeVisible();
    await expect(panel.getByText('12', { exact: true })).toBeVisible();

    // Add a 4th set row and complete set 1.
    await panel.getByRole('button', { name: '+ Set', exact: true }).click();
    await expect(panel.getByText('0/4', { exact: true })).toBeVisible();

    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
    await expect(panel.getByText('1/4', { exact: true })).toBeVisible();
    await expect(panel.getByText(/360\s*kg/)).toBeVisible();

    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await goToTab(page, 'workout');
    await expect(panel.getByText('1 session this week', { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    const sets = await queryRows(
      page,
      `SELECT set_number, weight, reps, completed
         FROM workout_session_sets
        ORDER BY set_number ASC`,
    );
    expect(sets).toEqual([
      { set_number: 1, weight: 30, reps: 12, completed: 1 },
      { set_number: 2, weight: 20, reps: 10, completed: 0 },
      { set_number: 3, weight: 20, reps: 10, completed: 0 },
      { set_number: 4, weight: 20, reps: 10, completed: 0 },
    ]);
  });
});
