import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows } from './helpers/dbHarness';
import { fillRoutineName } from './helpers/forms';

/**
 * Routine builder reopen draft & post-write visibility on V2 (`EnergyArenaScreen`).
 *
 * 1. Closing the `Create Routine` modal without saving (via Cancel or Close)
 *    preserves typed draft fields (name, description, exercises) when reopened.
 * 2. Even when the `INSERT INTO routine_exercises` worker request is held in
 *    flight, closing/reopening the saved routine flow never loses the persisted
 *    exercises once the save settles, and the form clears cleanly after commit.
 */

type HoldWindow = Window & {
  __armExerciseInsertHold?: () => void;
  __exerciseInsertHeld?: boolean;
};

async function installExerciseInsertHold(page: Page) {
  await page.addInitScript(() => {
    const proto = Worker.prototype;
    const originalPostMessage = proto.postMessage;
    const HOLD_MS = 1200;
    let armed = false;
    const win = window as HoldWindow;
    win.__exerciseInsertHeld = false;
    win.__armExerciseInsertHold = () => {
      armed = true;
      win.__exerciseInsertHeld = false;
    };
    proto.postMessage = function (
      message: unknown,
      transferOrOptions?: Transferable[] | StructuredSerializeOptions,
    ) {
      const options = Array.isArray(transferOrOptions)
        ? { transfer: transferOrOptions }
        : transferOrOptions;
      if (armed) {
        let text = '';
        try {
          text = JSON.stringify(message);
        } catch {
          text = '';
        }
        if (/INSERT INTO routine_exercises/i.test(text)) {
          armed = false;
          win.__exerciseInsertHeld = true;
          setTimeout(() => originalPostMessage.call(this, message, options), HOLD_MS);
          return;
        }
      }
      return originalPostMessage.call(this, message, options);
    };
  });
}

const WORKOUT_PANEL = '#sh-section-panel-workout';

test.describe('Workout routine builder reopen', () => {
  test.beforeEach(async ({ page }) => {
    await installExerciseInsertHold(page);
    await goToTab(page, 'workout');
    await clearDatabase(page);
    await goToTab(page, 'workout');
  });

  test('unsaved builder draft survives closing and reopening Create Routine, then clears after commit', async ({
    page,
  }) => {
    await fillRoutineName(page, 'Reopen Draft');
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });
    const nameInput = dialog.getByPlaceholder('e.g. Push Day Sculpt', { exact: true });
    const descInput = dialog.getByPlaceholder('Chest, shoulders, triceps power', { exact: true });
    const exInput = dialog.getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', {
      exact: true,
    });

    await descInput.fill('Upper strength focus');
    await exInput.fill('Barbell Bench Press, Pull-Up');

    // Close without saving and reopen immediately: draft fields must survive.
    await dialog.getByRole('button', { name: 'Close Create Routine', exact: true }).click();
    await expect(dialog).toHaveCount(0);

    await page
      .locator(WORKOUT_PANEL)
      .getByRole('button', { name: 'New Routine', exact: true })
      .click();
    await expect(dialog).toBeVisible();
    await expect(nameInput).toHaveValue('Reopen Draft');
    await expect(descInput).toHaveValue('Upper strength focus');
    await expect(exInput).toHaveValue('Barbell Bench Press, Pull-Up');

    // Hold the exercise insert in flight during Save Routine: button enters
    // Saving... state, waits for commit, then shows persisted exercises on deck.
    await page.evaluate(() => (window as HoldWindow).__armExerciseInsertHold?.());
    await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();
    await expect
      .poll(() => page.evaluate(() => (window as HoldWindow).__exerciseInsertHeld === true))
      .toBe(true);
    await expect(dialog).toBeHidden({ timeout: 15_000 });

    const panel = page.locator(WORKOUT_PANEL);
    await expect(panel.getByText('Reopen Draft', { exact: true }).first()).toBeVisible();
    await expect(panel.getByText('Barbell Bench Press', { exact: true })).toBeVisible();
    await expect(panel.getByText('Pull-Up', { exact: true })).toBeVisible();

    // Reopening Create Routine after commit starts with cleared name/description.
    await panel.getByRole('button', { name: 'New Routine', exact: true }).click();
    await expect(nameInput).toHaveValue('');
    await expect(descInput).toHaveValue('');
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();

    const rows = await queryRows(
      page,
      `SELECT re.name FROM routine_exercises re
         JOIN workout_routines r ON r.id = re.routine_id
        WHERE r.name = 'Reopen Draft' AND re.deleted_at IS NULL
        ORDER BY re.sort_order ASC`,
    );
    expect(rows).toEqual([{ name: 'Barbell Bench Press' }, { name: 'Pull-Up' }]);
  });
});
