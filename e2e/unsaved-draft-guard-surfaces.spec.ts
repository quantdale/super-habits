import { test, expect, type Page } from './fixtures';
import { clearDatabase } from './helpers/db';
import { goToTab } from './helpers/navigation';

/**
 * Beyond Calories, other explicit-save typed inputs register with the
 * app-wide unsaved-draft signal: while they hold unsaved text, a browser
 * refresh/close is guarded by `beforeunload` (and the PWA update banner asks
 * before reloading). Saving or clearing the text removes the guard.
 *
 * Probed the same way as calories-unsaved-draft.spec.ts: a cancelable
 * synthetic `beforeunload` and its `defaultPrevented`.
 */

async function unloadIsGuarded(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
}

test.describe('Unsaved draft guard: To Do quick add', () => {
  test('a typed quick-add title guards refresh until it is added', async ({ page }) => {
    await goToTab(page, 'todos');
    const input = page.getByLabel('Quick add task title');
    await expect(input).toBeVisible({ timeout: 20_000 });
    expect(await unloadIsGuarded(page)).toBe(false);

    await input.fill('Unsaved quick task');
    await expect.poll(() => unloadIsGuarded(page)).toBe(true);

    await page.getByRole('button', { name: 'Add task', exact: true }).click();
    await expect(page.getByText('Unsaved quick task', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(input).toHaveValue('');
    await expect.poll(() => unloadIsGuarded(page)).toBe(false);
  });

  test('clearing the quick-add title removes the guard', async ({ page }) => {
    await goToTab(page, 'todos');
    const input = page.getByLabel('Quick add task title');
    await input.fill('Typed then cleared');
    await expect.poll(() => unloadIsGuarded(page)).toBe(true);
    await input.fill('');
    await expect.poll(() => unloadIsGuarded(page)).toBe(false);
  });
});

test.describe('Unsaved draft guard: Daily plan', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'overview');
    await clearDatabase(page);
    await goToTab(page, 'overview');
    await page.getByRole('button', { name: 'Plan today', exact: true }).click();
  });

  test('a typed intention guards refresh until the plan is saved', async ({ page }) => {
    const intention = page.getByPlaceholder('What is the one thing that matters most today?');
    await expect(intention).toBeVisible({ timeout: 20_000 });
    expect(await unloadIsGuarded(page)).toBe(false);

    await intention.fill('Ship the unsaved-draft guard');
    await expect.poll(() => unloadIsGuarded(page)).toBe(true);

    await page.getByRole('button', { name: 'Save Plan', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Save Plan', exact: true })).toBeEnabled();
    await expect(intention).toHaveValue('Ship the unsaved-draft guard');
    await expect.poll(() => unloadIsGuarded(page)).toBe(false);

    // Editing the saved intention is unsaved again; restoring it is clean.
    await intention.fill('Ship the unsaved-draft guard!');
    await expect.poll(() => unloadIsGuarded(page)).toBe(true);
    await intention.fill('Ship the unsaved-draft guard');
    await expect.poll(() => unloadIsGuarded(page)).toBe(false);
  });

  test('clearing the typed intention removes the guard', async ({ page }) => {
    const intention = page.getByPlaceholder('What is the one thing that matters most today?');
    await intention.fill('Typed then cleared');
    await expect.poll(() => unloadIsGuarded(page)).toBe(true);
    await intention.fill('');
    await expect.poll(() => unloadIsGuarded(page)).toBe(false);
  });
});
