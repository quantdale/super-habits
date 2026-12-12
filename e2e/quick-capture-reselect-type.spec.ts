import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';

/**
 * Tapping the capture type that is already selected is not a mode switch, so
 * it must not wipe what the user typed. Before the fix, every tile press ran
 * the full reset, clearing the title (and calories) on a re-tap.
 */

async function openQuickCapture(page: Page) {
  await page
    .getByRole('button', { name: /^Quick (capture|add)$/ })
    .first()
    .click();
  await expect(page.getByPlaceholder('What do you want to remember?')).toBeVisible({
    timeout: 20_000,
  });
  return page.getByRole('dialog', { name: 'Quick add' });
}

test.describe('Quick capture: re-selecting the current type', () => {
  test('re-tapping the selected type keeps the typed title', async ({ page }) => {
    await goToTab(page, 'todos');
    const dialog = await openQuickCapture(page);
    const task = dialog.getByRole('button', { name: 'Task', exact: true });
    await task.click();
    await expect(task).toHaveAttribute('aria-pressed', 'true');

    const title = page.getByPlaceholder('What do you want to remember?');
    await title.fill('Keep this typed task');
    await task.click();
    await expect(task).toHaveAttribute('aria-pressed', 'true');
    await expect(title).toHaveValue('Keep this typed task');
  });

  test('re-tapping the selected Meal type keeps food name and calories', async ({ page }) => {
    await goToTab(page, 'todos');
    const dialog = await openQuickCapture(page);
    const meal = dialog.getByRole('button', { name: 'Meal', exact: true });
    await meal.click();
    await expect(meal).toHaveAttribute('aria-pressed', 'true');

    const food = page.getByPlaceholder('What do you want to remember?');
    await food.fill('Typed apple');
    const kcal = dialog.getByLabel('Calories', { exact: true });
    await kcal.fill('95');
    await meal.click();
    await expect(food).toHaveValue('Typed apple');
    await expect(kcal).toHaveValue('95');
  });
});
