import { test, expect } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { fillCaloriesMacros } from './helpers/forms';

/**
 * Warm Momentum 2.3 — data-entry determinism (OpenSpec
 * polish-warm-momentum-2-3-data-entry-modal-determinism-v1).
 *
 * These specs pin the two user-visible determinism contracts that unit tests
 * cannot fully cover:
 *
 * 1. Deterministic submit ownership — a rapid second activation of an
 *    in-flight submit MUST NOT create a second row (lib/submitGuard.ts).
 * 2. Deterministic modal transitions — at most one modal layer is ever
 *    interactive; Quick Capture, Settings, and Quick Capture → Focus transitions
 *    leave no interactive ghost of the outgoing sheet (core/ui/Modal.tsx).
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

  test('double-activating Add entry in rapid succession creates exactly one row', async ({
    page,
  }) => {
    await fillCaloriesMacros(page, 'Guarded oats', '10', '40', '5', '5');

    const addButton = page.getByText('Add entry', { exact: true }).last();
    await addButton.click({ force: true });
    // Second activation lands while the first submission is still in flight
    // (persist + refresh + modal close). The submit guard must swallow it.
    await addButton.click({ force: true, timeout: 2_000 }).catch(() => {
      // The button may already be disabled/loading or the modal already
      // closed — either way the second write must not happen.
    });

    await expect(page.getByText('Guarded oats', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    // W10 hero: 2000 − 235 = 1,765 kcal left, and the day-log row shows the
    // entry's computed kcal.
    await expect(page.getByText('1,765 kcal left')).toBeVisible({ timeout: 15_000 });

    // Exactly one row: the food name appears exactly once in the
    // meal-grouped day log (a duplicate entry would render a second
    // "Guarded oats" row), and the hero states the single-entry total
    // (2000 − 235 = 1,765 left; a duplicate would read 1,530 left).
    await expect(page.getByText('Guarded oats', { exact: true })).toHaveCount(1, {
      timeout: 15_000,
    });
    await expect(page.getByText('1,765 kcal left', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText('1,530 kcal left', { exact: true })).toHaveCount(0);
  });

  test('retained overlay transitions leave at most one interactive layer', async ({ page }) => {
    await goToTab(page, 'overview');

    await page.getByRole('button', { name: 'Quick capture', exact: true }).click();
    await expect(page.getByText('Add something', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('dialog')).toHaveCount(1);

    const captureInput = page.getByPlaceholder('What do you want to remember?');
    await captureInput.fill('30m run tomorrow');
    await expect(captureInput).toHaveValue('30m run tomorrow');

    await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByText('Add something', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Quick capture', exact: true })).toBeVisible();

    // Swapping to Settings opens exactly one interactive dialog with no Quick Capture ghost.
    await page.getByRole('button', { name: 'Open settings', exact: true }).click();
    await expect(page.getByText('Theme and display', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(page.getByText('Add something', { exact: true })).toHaveCount(0);

    await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByText('Theme and display', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Quick Capture -> Focus navigation dismisses the sheet cleanly with no orphaned modal.
    await page.getByRole('button', { name: 'Quick capture', exact: true }).click();
    const addDialog = page.getByRole('dialog', { name: 'Add' });
    await expect(addDialog).toBeVisible({ timeout: 15_000 });
    await addDialog.getByRole('button', { name: 'Focus', exact: true }).click();
    await addDialog.getByRole('button', { name: 'Start Focus', exact: true }).click();

    await expect(page.getByText('Add something', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(
      page
        .getByRole('tablist', { name: 'Section tabs' })
        .getByRole('tab', { name: 'Focus', exact: true }),
    ).toHaveAttribute('aria-selected', 'true');
  });
});
