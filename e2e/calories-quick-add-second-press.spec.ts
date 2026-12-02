import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows } from './helpers/dbHarness';

/**
 * Two quick-add presses in a row log two entries.
 *
 * The quick-add guard exists to stop one press firing twice in the same tick
 * (CG-3). It used to stay held until the whole Calories refresh (364-day
 * summary, frequent foods, saved meals) finished, so a second preset pressed
 * while that refresh was running — 200 then 300, or a keyboard user's next
 * key — was silently dropped (v2-keyboard-focus had to wait for each row
 * before pressing the next key). The guard now ends once the write commits.
 *
 * The refresh is made slow on purpose by holding the worker request that
 * prepares the next 364-day summary read.
 */

type HoldWindow = Window & {
  __armSummaryHold?: () => void;
  __summaryHeld?: boolean;
};

async function installSummaryHold(page: Page) {
  await page.addInitScript(() => {
    const proto = Worker.prototype;
    const originalPostMessage = proto.postMessage;
    const HOLD_MS = 2500;
    let armed = false;
    const win = window as HoldWindow;
    win.__summaryHeld = false;
    win.__armSummaryHold = () => {
      armed = true;
      win.__summaryHeld = false;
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
        if (/SUM\(calories\)\s+AS totalCalories/i.test(text)) {
          armed = false;
          win.__summaryHeld = true;
          setTimeout(() => originalPostMessage.call(this, message, options), HOLD_MS);
          return;
        }
      }
      return originalPostMessage.call(this, message, options);
    };
  });
}

test.describe('Calories quick add', () => {
  test.beforeEach(async ({ page }) => {
    await installSummaryHold(page);
    await goToTab(page, 'calories');
    await clearDatabase(page);
    await page.evaluate(() => {
      window.localStorage.removeItem('superhabits.calories.viewMode');
    });
    await page.reload({ waitUntil: 'load' });
    await goToTab(page, 'calories');
  });

  test('a second preset pressed while the first refresh runs is logged too', async ({ page }) => {
    const quickAddRows = page.getByRole('button', { name: 'Delete Quick add' });
    const first = page.getByRole('button', { name: 'Quick add 200 kilocalories', exact: true });
    const second = page.getByRole('button', { name: 'Quick add 300 kilocalories', exact: true });
    await expect(first).toBeVisible({ timeout: 20_000 });
    await expect(quickAddRows).toHaveCount(0);

    await page.evaluate(() => (window as HoldWindow).__armSummaryHold?.());
    await first.click();
    await expect
      .poll(() => page.evaluate(() => (window as HoldWindow).__summaryHeld === true))
      .toBe(true);
    await second.click();

    await expect(quickAddRows, 'both presses logged an entry').toHaveCount(2, {
      timeout: 15_000,
    });

    // The DB harness navigates away, so SQLite is read last.
    const rows = await queryRows(
      page,
      `SELECT calories FROM calorie_entries
       WHERE deleted_at IS NULL AND food_name = 'Quick add' ORDER BY calories ASC`,
    );
    expect(rows).toEqual([{ calories: 200 }, { calories: 300 }]);
  });
});
