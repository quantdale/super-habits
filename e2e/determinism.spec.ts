import { test, expect } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp } from './helpers/dbHarness';
import { fillCaloriesMacros } from './helpers/forms';

/**
 * WM2.3 data-entry determinism on V2 Living Sanctuary:
 *
 * 1. Deterministic submit ownership — a rapid second activation of an
 *    in-flight submit (`Plate Meal`) MUST NOT create a second row.
 * 2. Deterministic modal transitions — at most one modal layer is ever
 *    interactive; contextual modals, Quick Add, World Picker -> Settings, and
 *    Settings close transitions leave no interactive ghost dialog behind.
 */

test.describe('WM2.3 data-entry determinism', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'calories');
    await clearDatabase(page);
    await page.evaluate(() => {
      window.localStorage.removeItem('superhabits.calories.viewMode');
    });
    await page.reload({ waitUntil: 'load' });
    await goToTab(page, 'calories');
  });

  test('double-activating Plate Meal in rapid succession creates exactly one row', async ({
    page,
  }) => {
    await fillCaloriesMacros(page, 'Guarded oats', '10', '40', '5', '5');

    const modal = page.getByRole('dialog').filter({ hasText: 'Log a Meal' }).first();
    const plateButton = modal.getByRole('button', { name: 'Plate Meal', exact: true }).last();
    await plateButton.click({ force: true });
    // Second activation lands while the first submission is still in flight
    // (persist + refresh + modal close). The synchronous ref guard must swallow it.
    await plateButton.click({ force: true, timeout: 2_000 }).catch(() => {
      // The button may already be disabled/loading or the modal already
      // closed — either way the second write must not happen.
    });

    const panel = page.locator('#sh-section-panel-calories');
    await expect(panel.getByText('Guarded oats', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(panel.getByText('Plated Meals (1)', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    // 2000 - 235 = 1765 kcal remaining (a duplicate would read 1530).
    await expect(panel.getByText('1765', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('1530', { exact: true })).toHaveCount(0);

    // Row oracle: exactly one row persisted in SQLite.
    const rows = await queryRows(
      page,
      `SELECT food_name, calories FROM calorie_entries WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([{ food_name: 'Guarded oats', calories: 235 }]);
    await returnToApp(page);
  });

  test('retained shell and contextual modal transitions leave at most one interactive layer', async ({
    page,
  }) => {
    await goToTab(page, 'habits');

    // 1. Contextual modal opens cleanly with exactly one dialog layer and dismisses cleanly.
    await page
      .locator('#sh-section-panel-habits')
      .getByRole('button', { name: 'Add habit', exact: true })
      .click();
    const habitDialog = page.getByRole('dialog', { name: 'New Habit' });
    await expect(habitDialog).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('dialog')).toHaveCount(1);

    const nameInput = habitDialog.getByLabel('Habit name');
    await nameInput.fill('30m run tomorrow');
    await expect(nameInput).toHaveValue('30m run tomorrow');

    await habitDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // 2. Modal-to-modal transition: World Picker -> Settings & Backup closes the
    //    World dialog cleanly so only Settings remains mounted.
    await goToTab(page, 'overview');
    await page.getByRole('button', { name: 'Choose world theme', exact: true }).click();
    const worldDialog = page.getByRole('dialog', { name: 'Choose Your World' });
    await expect(worldDialog).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('dialog')).toHaveCount(1);

    await worldDialog.getByRole('button', { name: 'Settings & Backup', exact: true }).click();
    await expect(worldDialog).toHaveCount(0);
    await expect(page.getByText('Theme and display', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole('dialog')).toHaveCount(1);

    await page.getByRole('button', { name: 'Close settings', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // 3. Quick Add opens and dismisses cleanly with no orphaned dialog.
    await page.getByRole('button', { name: 'Quick Add', exact: true }).first().click();
    const quickDialog = page.getByRole('dialog', { name: 'Add to Your Day' });
    await expect(quickDialog).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await quickDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});
