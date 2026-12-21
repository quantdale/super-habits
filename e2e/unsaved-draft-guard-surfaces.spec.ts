import { test, expect, type Page } from './fixtures';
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
    const panel = page.locator('#sh-section-panel-todos');
    const input = panel.getByPlaceholder('Add a task...', { exact: true });
    await expect(input).toBeVisible({ timeout: 20_000 });
    expect(await unloadIsGuarded(page)).toBe(false);

    await input.fill('Unsaved quick task');
    await expect.poll(() => unloadIsGuarded(page)).toBe(true);

    await panel.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(panel.getByText('Unsaved quick task', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(input).toHaveValue('');
    await expect.poll(() => unloadIsGuarded(page)).toBe(false);
  });

  test('clearing the quick-add title removes the guard', async ({ page }) => {
    await goToTab(page, 'todos');
    const panel = page.locator('#sh-section-panel-todos');
    const input = panel.getByPlaceholder('Add a task...', { exact: true });
    await input.fill('Typed then cleared');
    await expect.poll(() => unloadIsGuarded(page)).toBe(true);
    await input.fill('');
    await expect.poll(() => unloadIsGuarded(page)).toBe(false);
  });
});
