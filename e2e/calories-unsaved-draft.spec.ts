import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { fillCaloriesMacros } from './helpers/forms';

/**
 * A browser refresh or tab close must not silently discard a half-typed
 * Calories entry. While the entry form holds unsaved input the page registers
 * a `beforeunload` guard; once the input is saved or cleared the guard goes
 * away so ordinary reloads stay prompt-free.
 *
 * The guard is probed with a cancelable synthetic `beforeunload` event: the
 * browser's own prompt only renders after sticky user activation and is
 * auto-dismissed by Playwright, while `defaultPrevented` is exactly the signal
 * the browser uses to decide whether to prompt.
 */

async function unloadIsGuarded(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
}

test.describe('Calories unsaved draft guard', () => {
  test('a typed draft guards refresh/close until it is saved', async ({ page }) => {
    await goToTab(page, 'calories');
    expect(await unloadIsGuarded(page)).toBe(false);

    await page.locator('#cal-entry-food').fill('Unsaved snack');
    await expect.poll(() => unloadIsGuarded(page)).toBe(true);

    await fillCaloriesMacros(page, 'Unsaved snack', '10', '0', '0', '0');
    await page.getByRole('button', { name: 'Save calorie entry' }).click();
    await expect(page.getByText('Unsaved snack', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator('#cal-entry-food')).toHaveValue('');
    await expect.poll(() => unloadIsGuarded(page)).toBe(false);
  });

  test('clearing the draft removes the guard', async ({ page }) => {
    await goToTab(page, 'calories');
    await page.getByRole('textbox', { name: 'Calories entry protein', exact: true }).fill('12');
    await expect.poll(() => unloadIsGuarded(page)).toBe(true);
    await page.getByRole('textbox', { name: 'Calories entry protein', exact: true }).fill('');
    await expect.poll(() => unloadIsGuarded(page)).toBe(false);
  });
});
