import { expect, test } from './fixtures';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp } from './helpers/dbHarness';
import { seedSql } from './helpers/seed';
import { installClock, advanceToNextDay, pageLocalNow } from './helpers/clock';
import {
  expectDraftOutcome,
  expectPreviewRowContains,
  openCommandScreen,
  parseCommand,
} from './helpers/commandObservation';

/**
 * Command Center implicit-date drift across local midnight (review vs commit).
 *
 * `log_habit` (like `log_calorie_entry` and `add_todo_to_daily_plan`) fills
 * "today" at REVIEW time, while the executor used to recompute `toDateKey()` at
 * CONFIRM time. A review opened at 23:59 and confirmed at 00:01 therefore wrote
 * to the NEXT local day with no warning — the Habit tick landed on a day whose
 * "Current" count was never previewed.
 *
 * The decided contract (see tests/integration/commandMidnightDayDrift.test.ts
 * for the real-SQLite half) is refusal, not silent re-targeting: the stale
 * confirm refuses with a message naming both days, the preview is re-rendered
 * on the NEW day, and only a second, informed Confirm writes.
 *
 * Manila 2026-08-14 23:59 == 2026-08-14T15:59Z (Asia/Manila is UTC+8, no DST;
 * playwright.config.ts pins the browser timezone).
 */
const START_EPOCH = Date.UTC(2026, 7, 14, 15, 59, 0, 0);

const HABIT_ID = 'habit_e2e_midnight';
const REVIEWED_DAY = '2026-08-14';
const NEXT_DAY = '2026-08-15';

async function seedHabit(page: Parameters<typeof seedSql>[0]) {
  await seedSql(
    page,
    `INSERT INTO habits (id, name, target_per_day, reminder_time, category, icon, color, rule_history, created_at, updated_at, deleted_at)
     VALUES ('${HABIT_ID}', 'Drink water', 1, NULL, 'anytime', 'local-drink', '#3b82f6', '[{"effective_from_date":"2026-01-01","weekdays":[1,2,3,4,5,6,7],"target_per_day":1}]', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', NULL);`,
  );
  await returnToApp(page);
}

test.describe('Command Center day rollover', () => {
  test('a Habit log reviewed at 23:59 never silently lands on the next day', async ({ page }) => {
    // Install the fake clock BEFORE the first render that mounts the app.
    await installClock(page, new Date(START_EPOCH));
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await clearDatabase(page);
    await seedHabit(page);

    await openCommandScreen(page);
    await parseCommand(page, 'add one to Drink water');

    // The preview promises the reviewed day, and says nothing has been written.
    await expectDraftOutcome(page, 'ready');
    await expectPreviewRowContains(page, 'Date', REVIEWED_DAY);

    // Midnight passes while the review sits on screen.
    await advanceToNextDay(page);
    expect(await pageLocalNow(page)).toMatch(/^2026-08-15/);

    // The first Confirm refuses instead of writing to the new day: the day the
    // user is about to save must be the day they were shown.
    await page.getByRole('button', { name: 'Confirm and save' }).click({ force: true });
    await expect(
      page.getByText(/reviewed on 2026-08-14, but it is now 2026-08-15/).first(),
    ).toBeVisible();
    await expect(page.getByText('Habit progress logged.', { exact: true })).toHaveCount(0);

    // The preview itself is re-rendered on the new day before any retry.
    await expectPreviewRowContains(page, 'Date', NEXT_DAY);

    // A second, informed Confirm writes that day — and only that day.
    await page.getByRole('button', { name: 'Confirm and save' }).click({ force: true });
    await expect(page.getByText('Habit progress logged.', { exact: true })).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT date_key, count FROM habit_completions WHERE habit_id = '${HABIT_ID}' ORDER BY date_key`,
    );
    expect(rows).toEqual([{ date_key: NEXT_DAY, count: 1 }]);
  });
});
