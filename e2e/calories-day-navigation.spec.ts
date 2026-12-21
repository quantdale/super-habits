import { type Page, expect, test } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { ensureAppContext, queryRows } from './helpers/dbHarness';
import { seedSql } from './helpers/seed';
import { browserLocalDateKeyOffset, browserLocalWeekday } from './helpers/browserDate';
import { clickCaloriesAddEntry, fillCaloriesMacros } from './helpers/forms';

// Date keys are browser-evaluated (post-W17 correction H08): the app's
// `toDateKey()` reads the browser's pinned Asia/Manila clock, so a Node-side
// `new Date()` would compare/seed the host's calendar day and break across a
// UTC/Manila boundary.

function isoAtLocal(key: string, hour: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d, hour, 0, 0, 0);
  return dt.toISOString();
}

async function seedEntryForDate(
  page: Page,
  id: string,
  dateKey: string,
  foodName: string,
  calories: number,
) {
  const created = isoAtLocal(dateKey, 9);
  await seedSql(
    page,
    `INSERT INTO calorie_entries (id,food_name,calories,protein,carbs,fats,fiber,meal_type,consumed_on,created_at,updated_at,deleted_at)
     VALUES ('${id}','${foodName}',${calories},10,50,6,8,'breakfast','${dateKey}','${created}','${created}',null);`,
  );
  await ensureAppContext(page);
  await goToTab(page, 'calories');
}

test.describe('Calories multi-day isolation and 7-day trend', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'calories');
    await clearDatabase(page);
    await goToTab(page, 'calories');
  });

  test('isolates past-day entries from today diary while surfacing them in 7-Day Energy Trend', async ({
    page,
  }) => {
    const yesterday = await browserLocalDateKeyOffset(page, -1);
    const today = await browserLocalDateKeyOffset(page, 0);
    await seedEntryForDate(page, 'cal_prev_1', yesterday, 'Yesterday oats', 315);

    const panel = page.locator('#sh-section-panel-calories');
    // Today's diary and hero stay strictly scoped to today.
    await expect(panel.getByText('0 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('Plated Meals (0)', { exact: true })).toBeVisible();
    await expect(panel.getByText('Yesterday oats', { exact: true })).toHaveCount(0);

    // Expanding 7-Day Energy Trend surfaces yesterday's 315 kcal bar.
    await panel.getByText('7-Day Energy Trend', { exact: true }).click();
    await expect(panel.getByText('315', { exact: true })).toBeVisible({ timeout: 15_000 });

    // Plating a meal today updates today's diary & bar without touching yesterday's row.
    await fillCaloriesMacros(page, 'Today lunch', '25', '50', '10', '0');
    await clickCaloriesAddEntry(page);
    await expect(panel.getByText('390 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('Plated Meals (1)', { exact: true })).toBeVisible();
    await expect(panel.getByText('390', { exact: true }).first()).toBeVisible();
    await expect(panel.getByText('315', { exact: true })).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT food_name, calories, consumed_on FROM calorie_entries WHERE deleted_at IS NULL ORDER BY consumed_on ASC`,
    );
    expect(rows).toEqual([
      { food_name: 'Yesterday oats', calories: 315, consumed_on: yesterday },
      { food_name: 'Today lunch', calories: 390, consumed_on: today },
    ]);
  });

  test('7-Day Energy Trend includes day -6 through today and excludes day -7', async ({ page }) => {
    const dayMinus6 = await browserLocalDateKeyOffset(page, -6);
    const dayMinus2 = await browserLocalDateKeyOffset(page, -2);
    const dayMinus7 = await browserLocalDateKeyOffset(page, -7);

    await seedSql(
      page,
      `INSERT INTO calorie_entries (id,food_name,calories,protein,carbs,fats,fiber,meal_type,consumed_on,created_at,updated_at,deleted_at) VALUES
        ('cal_d6','Edge in-window',412,20,40,12,0,'lunch','${dayMinus6}','${isoAtLocal(dayMinus6, 12)}','${isoAtLocal(dayMinus6, 12)}',null),
        ('cal_d2','Mid in-window',628,30,60,18,0,'dinner','${dayMinus2}','${isoAtLocal(dayMinus2, 19)}','${isoAtLocal(dayMinus2, 19)}',null),
        ('cal_d7','Older out-of-window',777,35,70,20,0,'dinner','${dayMinus7}','${isoAtLocal(dayMinus7, 19)}','${isoAtLocal(dayMinus7, 19)}',null);`,
    );
    await ensureAppContext(page);
    await goToTab(page, 'calories');

    const panel = page.locator('#sh-section-panel-calories');
    await expect(panel.getByText('0 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });

    await panel.getByText('7-Day Energy Trend', { exact: true }).click();
    await expect(panel.getByText('412', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('628', { exact: true })).toBeVisible();
    await expect(panel.getByText('777', { exact: true })).toHaveCount(0);
  });

  test('week-boundary check excludes future-dated entries from today and 7-day trend', async ({
    page,
  }) => {
    const weekday = await browserLocalWeekday(page);
    const mondayOffset = (weekday + 6) % 7;
    test.skip(mondayOffset === 6, 'Sunday start leaves no future day in the week strip');

    const tomorrow = await browserLocalDateKeyOffset(page, 1);
    const yesterday = await browserLocalDateKeyOffset(page, -1);
    await seedSql(
      page,
      `INSERT INTO calorie_entries (id,food_name,calories,protein,carbs,fats,fiber,meal_type,consumed_on,created_at,updated_at,deleted_at) VALUES
        ('cal_yest','Logged oats',345,10,50,6,8,'breakfast','${yesterday}','${isoAtLocal(yesterday, 9)}','${isoAtLocal(yesterday, 9)}',null),
        ('cal_tom','Future meal',888,40,80,25,0,'lunch','${tomorrow}','${isoAtLocal(tomorrow, 12)}','${isoAtLocal(tomorrow, 12)}',null);`,
    );
    await ensureAppContext(page);
    await goToTab(page, 'calories');

    const panel = page.locator('#sh-section-panel-calories');
    await expect(panel.getByText('0 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('Future meal', { exact: true })).toHaveCount(0);

    await panel.getByText('7-Day Energy Trend', { exact: true }).click();
    await expect(panel.getByText('345', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('888', { exact: true })).toHaveCount(0);
  });
});
