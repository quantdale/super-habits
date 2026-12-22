import { test, expect } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { advanceToNextDay, installClock, setLocalTime } from './helpers/clock';
import { queryRows, returnToApp } from './helpers/dbHarness';
import { browserLocalDateKeyOffset } from './helpers/browserDate';
import { seedSql } from './helpers/seed';
import { clickCaloriesAddEntry, fillCaloriesMacros } from './helpers/forms';

/**
 * Backwards clock / timezone move and midnight rollover while mounted on
 * V2 `FlavorKitchenScreen`.
 *
 * Contract: the day the surface SHOWS is the day every write uses. When the
 * local clock rewinds, the surface must immediately re-anchor to the new
 * `todayKey` so entries from the now-future day disappear and any newly plated
 * meal lands on the visible rewound day. Likewise, confirming a pending delete
 * of a previous-day meal after midnight must remove only that meal and keep the
 * new day's totals and entries visible.
 *
 * Manila (UTC+8, pinned by playwright.config.ts):
 *   START = 2026-11-18 23:40 local, BACK_TO = 2026-11-10 00:30 local.
 */
const START = new Date(Date.UTC(2026, 10, 18, 15, 40, 0));
const BACK_TO = new Date(Date.UTC(2026, 10, 9, 16, 30, 0));
const START_TODAY = '2026-11-18';
const BACKWARDS_TODAY = '2026-11-10';

test.describe('Calories backwards clock move', () => {
  test('keeps the shown day and the written day identical after a backwards clock move', async ({
    page,
  }) => {
    await installClock(page, START);
    await goToTab(page, 'calories');
    await clearDatabase(page);
    await goToTab(page, 'calories');

    const panel = page.locator('#sh-section-panel-calories');

    // 1. Log a meal on START (2026-11-18).
    await fillCaloriesMacros(page, 'Future feast', '40', '60', '20', '0');
    await clickCaloriesAddEntry(page);
    await expect(panel.getByText('580 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('Future feast', { exact: true }).first()).toBeVisible();

    // 2. Move the clock BACKWARDS past that day (now 2026-11-10 locally).
    await setLocalTime(page, BACK_TO);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

    // 3. The surface must stop displaying the now-future day and show empty today.
    await expect(panel.getByText('0 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByRole('button', { name: /^Remove (?!one glass)/ })).toHaveCount(0);
    await expect(panel.getByText('Future feast', { exact: true })).toHaveCount(0);

    // 4. Logging a meal now lands on the rewound local day and appears immediately.
    await fillCaloriesMacros(page, 'Rewound lunch', '25', '25', '0', '0');
    await clickCaloriesAddEntry(page);
    await expect(panel.getByText('200 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('1,800', { exact: true })).toBeVisible();
    await expect(panel.getByText('Rewound lunch', { exact: true }).first()).toBeVisible();
    await expect(panel.getByRole('button', { name: /^Remove (?!one glass)/ })).toHaveCount(1);

    expect(await browserLocalDateKeyOffset(page, 7)).toBe('2026-11-17');

    const rows = await queryRows(
      page,
      `SELECT food_name, consumed_on FROM calorie_entries WHERE deleted_at IS NULL ORDER BY consumed_on ASC`,
    );
    expect(rows).toEqual([
      { food_name: 'Rewound lunch', consumed_on: BACKWARDS_TODAY },
      { food_name: 'Future feast', consumed_on: START_TODAY },
    ]);
  });

  test('deleting a previous-day entry after midnight keeps the new day visible', async ({
    page,
  }) => {
    await installClock(page, START);
    await goToTab(page, 'calories');
    await clearDatabase(page);
    const oldDay = await browserLocalDateKeyOffset(page, 0);
    const newDay = await browserLocalDateKeyOffset(page, 1);
    const timestamp = START.toISOString();
    await seedSql(
      page,
      `INSERT INTO calorie_entries
         (id, food_name, calories, protein, carbs, fats, fiber, meal_type, consumed_on, created_at, updated_at)
       VALUES
         ('cal_1', 'Late dinner', 300, 20, 30, 10, 3, 'dinner', '${oldDay}', '${timestamp}', '${timestamp}'),
         ('cal_2', 'Morning oats', 450, 15, 75, 10, 5, 'breakfast', '${newDay}', '${timestamp}', '${timestamp}');`,
    );
    await returnToApp(page);
    await goToTab(page, 'calories');

    const panel = page.locator('#sh-section-panel-calories');
    await expect(panel.getByText('300 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await panel.getByRole('button', { name: 'Remove Late dinner', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Remove Meal' });
    await expect(dialog).toBeVisible();

    // Advance past midnight while the confirmation dialog is still open.
    await advanceToNextDay(page);
    await expect(panel.getByText('450 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('Morning oats', { exact: true }).first()).toBeVisible();

    // Confirming deletes the previous-day entry and keeps today's meal & totals visible.
    await dialog.getByRole('button', { name: 'Remove Meal', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });
    await expect(panel.getByText('450 / 2,000 kcal')).toBeVisible();
    await expect(panel.getByRole('button', { name: /^Remove (?!one glass)/ })).toHaveCount(1);
    await expect(panel.getByText('Morning oats', { exact: true }).first()).toBeVisible();

    const rows = await queryRows(
      page,
      'SELECT id, consumed_on FROM calorie_entries WHERE deleted_at IS NULL ORDER BY id',
    );
    expect(rows).toEqual([{ id: 'cal_2', consumed_on: newDay }]);
  });
});
