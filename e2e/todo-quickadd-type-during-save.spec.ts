import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows } from './helpers/dbHarness';

/**
 * Text typed into To Do quick add while the previous task is still saving
 * survives the save landing.
 *
 * The input stays editable during the write, and the post-save clear must not
 * blank the field unconditionally — wiping the next task the user had already
 * started typing. It must clear only the text that was saved.
 *
 * The save is made slow on purpose by holding the worker request that
 * prepares the next `INSERT INTO todos`.
 */

type HoldWindow = Window & {
  __armTodoInsertHold?: () => void;
  __todoInsertHeld?: boolean;
};

async function installInsertHold(page: Page) {
  await page.addInitScript(() => {
    const proto = Worker.prototype;
    const originalPostMessage = proto.postMessage;
    const HOLD_MS = 2000;
    let armed = false;
    const win = window as HoldWindow;
    win.__todoInsertHeld = false;
    win.__armTodoInsertHold = () => {
      armed = true;
      win.__todoInsertHeld = false;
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
        if (/INSERT INTO todos\b/i.test(text)) {
          armed = false;
          win.__todoInsertHeld = true;
          setTimeout(() => originalPostMessage.call(this, message, options), HOLD_MS);
          return;
        }
      }
      return originalPostMessage.call(this, message, options);
    };
  });
}

test.describe('To Do quick add', () => {
  test.beforeEach(async ({ page }) => {
    await installInsertHold(page);
    await goToTab(page, 'todos');
    await clearDatabase(page);
    await goToTab(page, 'todos');
  });

  test('the next task typed while the previous one saves is kept', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-todos');
    const quickAdd = panel.getByPlaceholder('Add a task...', { exact: true });
    await expect(quickAdd).toBeVisible({ timeout: 20_000 });

    await page.evaluate(() => (window as HoldWindow).__armTodoInsertHold?.());
    await quickAdd.fill('First task');
    await quickAdd.press('Enter');
    await expect
      .poll(() => page.evaluate(() => (window as HoldWindow).__todoInsertHeld === true))
      .toBe(true);
    await quickAdd.fill('Second task');

    await expect(panel.getByText('First task', { exact: true }).first()).toBeVisible({
      timeout: 10_000,
    });
    await expect(quickAdd, 'the new draft survives the first save').toHaveValue('Second task');
    await page.waitForTimeout(500);
    await expect(quickAdd).toHaveValue('Second task');

    await quickAdd.press('Enter');
    await expect(panel.getByText('Second task', { exact: true }).first()).toBeVisible({
      timeout: 10_000,
    });
    await expect(quickAdd, 'an unchanged draft still clears on save').toHaveValue('');

    // The DB harness navigates away, so SQLite is read last.
    const rows = await queryRows(
      page,
      `SELECT title FROM todos WHERE deleted_at IS NULL ORDER BY title ASC`,
    );
    expect(rows).toEqual([{ title: 'First task' }, { title: 'Second task' }]);
  });
});
