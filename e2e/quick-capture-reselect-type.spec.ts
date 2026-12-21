import { test, expect, type Page } from './fixtures';
import { clearDatabase } from './helpers/db';
import { goToTab } from './helpers/navigation';

/**
 * Tapping the capture type that is already selected is not a mode switch, so
 * it must not wipe what the user typed. Before the fix, every tile press ran
 * the full reset, clearing the title (and calories) on a re-tap.
 */

async function openQuickAdd(page: Page) {
  await page.getByRole('button', { name: 'Quick Add', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Add to Your Day' });
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await expect(dialog.getByPlaceholder('e.g. Ship landing page polish')).toBeVisible({
    timeout: 10_000,
  });
  return dialog;
}

test.describe('Quick capture: re-selecting the current type', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'todos');
    await clearDatabase(page);
    await goToTab(page, 'todos');
  });

  test('re-tapping the selected type keeps the typed title and captures cleanly', async ({
    page,
  }) => {
    const dialog = await openQuickAdd(page);
    const task = dialog.getByRole('button', { name: 'Task', exact: true });
    await task.click();

    const title = dialog.getByPlaceholder('e.g. Ship landing page polish');
    await expect(title).toBeVisible();
    await title.fill('Keep this typed task');
    await task.click();
    await expect(title).toBeVisible();
    await expect(title).toHaveValue('Keep this typed task');

    await dialog.getByRole('button', { name: 'Capture', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 10_000 });
    await expect(page.getByText('Keep this typed task', { exact: true }).first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test('re-tapping the selected Meal type keeps food name and calories', async ({ page }) => {
    const dialog = await openQuickAdd(page);
    const meal = dialog.getByRole('button', { name: 'Meal', exact: true });
    await meal.click();

    const food = dialog.getByPlaceholder('e.g. Berry protein smoothie');
    await expect(food).toBeVisible();
    await food.fill('Typed apple');
    const kcal = dialog.getByLabel('Calories (kcal)', { exact: true });
    await expect(kcal).toBeVisible();
    await kcal.fill('95');
    await meal.click();
    await expect(food).toHaveValue('Typed apple');
    await expect(kcal).toHaveValue('95');
  });
});
