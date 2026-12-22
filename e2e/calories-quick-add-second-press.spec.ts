import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows } from './helpers/dbHarness';

/**
 * Two pantry presses in a row must log two entries.
 *
 * The pantry queue exists to stop one press firing twice in the same tick
 * (CG-3), NOT to drop a second distinct pantry tap pressed while the post-write
 * nutrition refresh (`listCalorieEntriesInRange`) is still running.
 *
 * The refresh is made slow on purpose by holding the worker requests that
 * prepare `listCalorieEntriesInRange` (`consumed_on >= ? AND consumed_on <= ?`)
 * across both the section-refresh listener and `logMeal`'s own awaited
 * `refreshNutritionSlice()`.
 */

type HoldWindow = Window & {
  __armSummaryHold?: () => void;
  __disarmSummaryHold?: () => void;
  __summaryHeldCount?: number;
};

async function installSummaryHold(page: Page) {
  await page.addInitScript(() => {
    const proto = Worker.prototype;
    const originalPostMessage = proto.postMessage;
    const HOLD_MS = 2500;
    let armed = false;
    const win = window as HoldWindow;
    win.__summaryHeldCount = 0;
    win.__armSummaryHold = () => {
      armed = true;
      win.__summaryHeldCount = 0;
    };
    win.__disarmSummaryHold = () => {
      armed = false;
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
        if (/consumed_on\s*>=\s*\?\s*AND\s*consumed_on\s*<=\s*\?/i.test(text)) {
          win.__summaryHeldCount = (win.__summaryHeldCount ?? 0) + 1;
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
    await goToTab(page, 'calories');
  });

  test('a second preset pressed while the first refresh runs is logged too', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-calories');
    await panel.getByRole('button', { name: 'Browse the food pantry', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Log food' });

    const first = dialog.getByText('Avocado Toast & Poached Egg', { exact: true }).first();
    const second = dialog.getByText('Buttermilk Pancakes', { exact: true }).first();
    await expect(first).toBeVisible({ timeout: 20_000 });
    await expect(second).toBeVisible({ timeout: 20_000 });

    await page.evaluate(() => (window as HoldWindow).__armSummaryHold?.());
    await first.click();
    // Both emitSectionRefresh(['calories']) and logMeal's own refreshNutritionSlice()
    // execute listCalorieEntriesInRange; wait for >= 2 held requests so logMeal's
    // awaited refresh is demonstrably in flight when the second dish is pressed.
    await expect
      .poll(() => page.evaluate(() => (window as HoldWindow).__summaryHeldCount ?? 0))
      .toBeGreaterThanOrEqual(2);
    await second.click();
    await page.evaluate(() => (window as HoldWindow).__disarmSummaryHold?.());

    await expect(panel.getByText('940 / 2,000 kcal'), 'both presses logged an entry').toBeVisible({
      timeout: 15_000,
    });

    const rows = await queryRows(
      page,
      `SELECT food_name, calories FROM calorie_entries
       WHERE deleted_at IS NULL ORDER BY calories ASC`,
    );
    expect(rows).toEqual([
      { food_name: 'Avocado Toast & Poached Egg', calories: 420 },
      { food_name: 'Buttermilk Pancakes', calories: 520 },
    ]);
  });
});
