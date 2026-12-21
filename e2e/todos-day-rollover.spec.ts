import { test, expect } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { returnToApp } from './helpers/dbHarness';
import { seedSql } from './helpers/seed';
import { advanceToNextDay, installClock } from './helpers/clock';

/**
 * To Do derived "today" state across a local-midnight rollover while the app
 * stays mounted (CG-1 / `past-midnight-freshness` applied to V2 `QuestBoardScreen`).
 *
 * V2 `QuestBoardScreen` renders `Due YYYY-MM-DD` whenever `todo.due_date > data.todayKey`.
 * Across local midnight, a task due tomorrow becomes due today, so its future
 * `Due 2026-08-04` badge must disappear live without a reload, and any active
 * daily recurrence series rolls over cleanly.
 *
 * Manila 2026-08-03 23:55 == 2026-08-03T15:55Z (Asia/Manila is UTC+8, no DST;
 * playwright.config.ts pins the browser timezone).
 */
const START_EPOCH = Date.UTC(2026, 7, 3, 15, 55, 0, 0);

test.describe('To Do day rollover', () => {
  test.beforeEach(async ({ page }) => {
    await installClock(page, new Date(START_EPOCH));
    await goToTab(page, 'todos');
    await clearDatabase(page);
    await goToTab(page, 'todos');
    await seedSql(
      page,
      `INSERT INTO todos (id,title,completed,priority,sort_order,due_date,created_at,updated_at)
       VALUES ('todo_rollover_1','Pay the electricity bill',0,'normal',0,'2026-08-04','2026-08-03T15:50:00.000Z','2026-08-03T15:50:00.000Z');`,
    );
    await returnToApp(page);
    await goToTab(page, 'todos');
  });

  test('future due-date badge follows the local day across midnight while mounted', async ({
    page,
  }) => {
    const panel = page.locator('#sh-section-panel-todos');

    // 23:55 on Mon Aug 3: task due Tue Aug 4 is strictly in the future -> shows "Due 2026-08-04".
    await expect(panel.getByText('Pay the electricity bill', { exact: true })).toBeVisible();
    await expect(panel.getByText('Due 2026-08-04', { exact: true })).toBeVisible();

    // Cross local midnight with the app still mounted (Tue Aug 4 00:01).
    await advanceToNextDay(page);

    // Task is now due today, so the future-dated badge clears live without reload.
    await expect(panel.getByText('Pay the electricity bill', { exact: true })).toBeVisible();
    await expect(panel.getByText('Due 2026-08-04', { exact: true })).toHaveCount(0, {
      timeout: 15_000,
    });
  });
});
