import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows } from './helpers/dbHarness';
import { fillRoutineName } from './helpers/forms';

/**
 * Reopening the routine builder right after an edit must show that edit.
 *
 * The builder's draft fields (progression increment, min/max reps, …) seed
 * ONCE from the exercise snapshot they mount with, so the snapshot a reopen
 * renders must be read after every queued builder write has committed. Before
 * the fix the reopen read raced the still-queued write: the increment the user
 * had just typed showed blank for the whole session (CI flake in
 * workout-gym-v2 "runs a guided strength set", run 46827060249).
 *
 * The race is made deterministic by holding the worker request that prepares
 * the next `UPDATE routine_exercises` for a moment, so the write is still in
 * flight while the builder is closed and reopened.
 */

type HoldWindow = Window & {
  __armExerciseUpdateHold?: () => void;
  __exerciseUpdateHeld?: boolean;
};

async function installUpdateHold(page: Page) {
  await page.addInitScript(() => {
    const proto = Worker.prototype;
    const originalPostMessage = proto.postMessage;
    const HOLD_MS = 1500;
    let armed = false;
    const win = window as HoldWindow;
    win.__exerciseUpdateHeld = false;
    win.__armExerciseUpdateHold = () => {
      armed = true;
      win.__exerciseUpdateHeld = false;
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
        if (/UPDATE routine_exercises/i.test(text)) {
          armed = false;
          win.__exerciseUpdateHeld = true;
          setTimeout(() => originalPostMessage.call(this, message, options), HOLD_MS);
          return;
        }
      }
      return originalPostMessage.call(this, message, options);
    };
  });
}

test.describe('Workout routine builder reopen', () => {
  test.beforeEach(async ({ page }) => {
    await installUpdateHold(page);
    await goToTab(page, 'workout');
    await clearDatabase(page);
    await goToTab(page, 'workout');
  });

  test('a value typed just before closing is shown after an immediate reopen', async ({ page }) => {
    await fillRoutineName(page, 'Reopen Draft');
    await page.getByText('Add routine', { exact: true }).click();
    await page.getByText('Reopen Draft', { exact: true }).first().click();
    const builder = page.getByRole('dialog');
    await builder.getByText('Choose from exercise library', { exact: true }).click();
    await page
      .getByRole('dialog')
      .last()
      .getByRole('button', { name: 'Add Barbell Bench Press' })
      .click();
    await builder.getByRole('button', { name: 'Linear', exact: true }).click();
    const increment = builder.getByRole('textbox', {
      name: 'Barbell Bench Press progression increment',
    });
    await expect(increment).toBeVisible();

    await page.evaluate(() => (window as HoldWindow).__armExerciseUpdateHold?.());
    await increment.fill('2.5');
    await expect
      .poll(() => page.evaluate(() => (window as HoldWindow).__exerciseUpdateHeld === true))
      .toBe(true);
    await builder.getByLabel('Close').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.getByText('Reopen Draft', { exact: true }).first().click();
    const reopened = page.getByRole('dialog');
    await reopened.getByText('Barbell Bench Press', { exact: true }).click();
    await expect(
      reopened.getByRole('textbox', { name: 'Barbell Bench Press progression increment' }),
    ).toHaveValue('2.5');

    const rows = await queryRows(
      page,
      `SELECT progression_mode, progression_increment FROM routine_exercises
       WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([{ progression_mode: 'linear', progression_increment: 2.5 }]);
  });
});
