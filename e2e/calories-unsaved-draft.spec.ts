import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clickCaloriesAddEntry, fillCaloriesMacros } from './helpers/forms';

/**
 * A browser refresh or tab close must not silently discard a half-typed
 * Nutrition entry in V2 `FlavorKitchenScreen`'s "Plate a Dish" modal.
 * While the modal holds unsaved input the page registers a `beforeunload`
 * guard via `useUnsavedDraft`; once the input is saved, cleared, or cancelled,
 * the guard goes away so ordinary reloads stay prompt-free.
 */

async function unloadIsGuarded(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
}

async function openPlateModal(page: Page) {
  const panel = page.locator('#sh-section-panel-calories');
  await panel.getByRole('button', { name: 'Plate Meal', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Plate a Dish' });
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  return dialog;
}

test.describe('Calories unsaved draft guard', () => {
  test('a typed draft guards refresh/close until it is saved', async ({ page }) => {
    await goToTab(page, 'calories');
    expect(await unloadIsGuarded(page)).toBe(false);

    const dialog = await openPlateModal(page);
    expect(await unloadIsGuarded(page)).toBe(false);

    await dialog.getByLabel('Meal name').fill('Unsaved snack');
    await expect.poll(() => unloadIsGuarded(page)).toBe(true);

    await fillCaloriesMacros(page, 'Unsaved snack', '10', '0', '0', '0');
    await clickCaloriesAddEntry(page);
    await expect(dialog).toBeHidden({ timeout: 15_000 });
    await expect(
      page
        .locator('#sh-section-panel-calories')
        .getByText('Unsaved snack', { exact: true })
        .first(),
    ).toBeVisible({ timeout: 15_000 });
    await expect.poll(() => unloadIsGuarded(page)).toBe(false);
  });

  test('clearing or cancelling the draft removes the guard', async ({ page }) => {
    await goToTab(page, 'calories');
    const dialog = await openPlateModal(page);

    await dialog.getByLabel('Protein (g)').fill('12');
    await expect.poll(() => unloadIsGuarded(page)).toBe(true);

    await dialog.getByLabel('Protein (g)').fill('');
    await expect.poll(() => unloadIsGuarded(page)).toBe(false);

    await dialog.getByLabel('Meal name').fill('Discarded draft');
    await expect.poll(() => unloadIsGuarded(page)).toBe(true);
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect.poll(() => unloadIsGuarded(page)).toBe(false);
  });
});
