import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp } from './helpers/dbHarness';
import { seedSql } from './helpers/seed';
import { advanceToNextDay, installClock, setLocalTime } from './helpers/clock';

/**
 * Habits rollover freshness across local midnight and clock rewind while
 * mounted (CG-1 / `past-midnight-freshness` applied to V2 `HabitGardenScreen`).
 *
 * Manila 2026-08-03 23:55 == 2026-08-03T15:55Z (Asia/Manila is UTC+8, no DST;
 * playwright.config.ts pins the browser timezone).
 */
const START_EPOCH = Date.UTC(2026, 7, 3, 15, 55, 0, 0);

async function dismissMilestoneIfOpen(page: Page) {
  const cta = page
    .getByRole('button', {
      name: /^(?:Celebrate|Celebrate & Continue|Admire Conservatory|Lock In Gains|Continue|Keep the streak going)$/,
    })
    .first();
  if ((await cta.count()) > 0 && (await cta.isVisible().catch(() => false))) {
    await cta.click();
    await cta.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => {});
  }
}

function habitDetailsButton(page: Page, name: string) {
  return page
    .locator('#sh-section-panel-habits')
    .getByRole('button', { name: new RegExp(`^Open ${name} details\\.`) })
    .first();
}

test.describe('Habits day rollover', () => {
  test.beforeEach(async ({ page }) => {
    // Install the fake clock BEFORE the first navigation that mounts the app.
    await installClock(page, new Date(START_EPOCH));
    await goToTab(page, 'habits');
    await clearDatabase(page);
    await goToTab(page, 'habits');
    await seedSql(
      page,
      `INSERT INTO habits (id,name,target_per_day,reminder_time,category,icon,color,created_at,updated_at,deleted_at) VALUES ('habit_rollover_1','Drink water',1,null,'anytime','water-drop','#22c55e','2026-07-01T10:00:00.000Z','2026-07-01T10:00:00.000Z',null);`,
    );
    await returnToApp(page);
    await goToTab(page, 'habits');
  });

  test('today completion resets across midnight while preserving streak and yesterday row', async ({
    page,
  }) => {
    const panel = page.locator('#sh-section-panel-habits');
    const card = () => habitDetailsButton(page, 'Drink water').locator('..');

    // 23:55 on Mon Aug 3: check in for today.
    await expect(panel.getByRole('button', { name: 'To Do (1)', exact: true })).toBeVisible();
    await card().getByRole('button', { name: 'Check In Today', exact: true }).click();
    await dismissMilestoneIfOpen(page);
    await expect(card().getByRole('button', { name: 'Completed', exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect(panel.getByRole('button', { name: 'Done (1)', exact: true })).toBeVisible();

    // Cross local midnight with the app still mounted (Tue Aug 4 00:01).
    await advanceToNextDay(page);

    // Today's check-in must follow the new day cleanly, keeping yesterday's streak.
    await expect(card().getByRole('button', { name: 'Check In Today', exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(panel.getByRole('button', { name: 'Done (0)', exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'To Do (1)', exact: true })).toBeVisible();
    await expect(habitDetailsButton(page, 'Drink water')).toHaveAttribute(
      'aria-label',
      /^Open Drink water details\. 0 of 1\b.*1 day streak$/,
    );

    expect(await queryRows(page, 'SELECT date_key, count FROM habit_completions')).toEqual([
      { date_key: '2026-08-03', count: 1 },
    ]);
  });

  test('clock rewind updates todayKey and writes completions to the rewound date', async ({
    page,
  }) => {
    const panel = page.locator('#sh-section-panel-habits');
    const card = () => habitDetailsButton(page, 'Drink water').locator('..');

    // Local Saturday Aug 1.
    await setLocalTime(page, new Date(Date.UTC(2026, 7, 1, 3)));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(card().getByRole('button', { name: 'Check In Today', exact: true })).toBeVisible();
    await card().getByRole('button', { name: 'Check In Today', exact: true }).click();
    await dismissMilestoneIfOpen(page);
    await expect(panel.getByRole('button', { name: 'Done (1)', exact: true })).toBeVisible();

    // Advance 2 days to Monday Aug 3: today resets to 0/1 while Aug 1 stays persisted.
    await advanceToNextDay(page, { days: 2 });
    await expect(card().getByRole('button', { name: 'Check In Today', exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(panel.getByRole('button', { name: 'Done (0)', exact: true })).toBeVisible();

    expect(await queryRows(page, 'SELECT date_key, count FROM habit_completions')).toEqual([
      { date_key: '2026-08-01', count: 1 },
    ]);
  });

  test('effective-dated rule_history target updates live across midnight', async ({ page }) => {
    await seedSql(
      page,
      `UPDATE habits SET target_per_day = 2, rule_history =
        '[{"effective_from_date":"2026-07-01","weekdays":[1,2,3,4,5,6,7],"target_per_day":1},{"effective_from_date":"2026-08-04","weekdays":[1,2,3,4,5,6,7],"target_per_day":2}]'
        WHERE id = 'habit_rollover_1';`,
    );
    await returnToApp(page);
    await goToTab(page, 'habits');
    const card = () => habitDetailsButton(page, 'Drink water').locator('..');

    // Aug 3: effective target is 1.
    await expect(card().getByRole('button', { name: 'Check In Today', exact: true })).toBeVisible();

    // Aug 4: effective target rises to 2 without reload.
    await advanceToNextDay(page);
    await expect(
      card().getByRole('button', { name: 'Check in +1 (0/2)', exact: true }),
    ).toBeVisible({ timeout: 15_000 });
  });
});
