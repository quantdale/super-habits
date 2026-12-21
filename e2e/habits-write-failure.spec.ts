import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { seedSql } from './helpers/seed';

/**
 * Tier-2 silent-write honesty: Habits mutations (`create`, `remove`, `check-in`).
 *
 * Pins the full contract at the REAL SQLite boundary using `RAISE(ABORT)` triggers:
 *  a. a rejected write is announced via an accessible alert (`role="alert"`),
 *     and modals never close as if they saved;
 *  b. the durable row and sync_outbox stay untouched (no phantom row, tombstone,
 *     or outbox intent);
 *  c. once the injected failure is removed, retrying from the UI succeeds and
 *     persists exactly once.
 */

const HABIT_NAME = 'Lifecycle probe';
const CREATE_TRIGGER = 'habits_wfail_create';
const REMOVE_TRIGGER = 'habits_wfail_remove';
const CHECKIN_TRIGGER = 'habits_wfail_checkin';

async function seedHabit(page: Page): Promise<void> {
  const timestamp = new Date().toISOString();
  await seedSql(
    page,
    `INSERT INTO habits
       (id, name, target_per_day, reminder_time, category, icon, color, status,
        rule_history, lifecycle_history, created_at, updated_at, deleted_at)
     VALUES ('habit_wfail_probe', '${HABIT_NAME}', 1, NULL, 'anytime', 'check-circle',
             '#0ea5e9', 'active',
             '[{"effective_from_date":"2026-01-01","weekdays":[1,2,3,4,5,6,7],"target_per_day":1}]',
             '[]', '${timestamp}', '${timestamp}', NULL);`,
  );
  await returnToApp(page);
  await goToTab(page, 'habits');
  await expect(
    page.locator('#sh-section-panel-habits').getByText(HABIT_NAME, { exact: true }).first(),
  ).toBeVisible({ timeout: 15_000 });
}

async function openRemoveConfirm(page: Page): Promise<void> {
  const panel = page.locator('#sh-section-panel-habits');
  await panel
    .getByRole('button', { name: new RegExp(`^Open ${HABIT_NAME} details\\.`) })
    .first()
    .click();
  const detail = page.getByRole('dialog', { name: HABIT_NAME });
  await expect(detail).toBeVisible({ timeout: 10_000 });
  await detail.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Remove Habit' })).toBeVisible({ timeout: 10_000 });
}

async function habitIntents(page: Page): Promise<Record<string, unknown>[]> {
  return queryRows(page, `SELECT operation FROM sync_outbox WHERE entity = 'habits'`);
}

test.describe('Habits write-failure honesty', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTab(page, 'habits');
    await clearDatabase(page);
    await goToTab(page, 'habits');
  });

  test('a rejected create keeps the New Habit modal open with an alert, leaves DB/outbox empty, then retries once', async ({
    page,
  }) => {
    await seedSql(
      page,
      `CREATE TRIGGER ${CREATE_TRIGGER}
         BEFORE INSERT ON habits
         BEGIN SELECT RAISE(ABORT, 'create-write-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'habits');

    const panel = page.locator('#sh-section-panel-habits');
    await panel.getByRole('button', { name: 'Add habit', exact: true }).first().click();
    const dialog = page.getByRole('dialog', { name: 'New Habit' });
    await dialog.getByLabel('Habit name').fill('Blocked habit');
    await dialog.getByLabel('Daily target value').fill('1');
    await dialog.getByRole('button', { name: 'Create Habit', exact: true }).click();

    // (a) Visible alert + modal stays open.
    await expect(page.getByRole('alert').getByText('Habit not saved')).toBeVisible({
      timeout: 10_000,
    });
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(500);

    // (b) Durable truth: no row and no outbox intent.
    expect(await queryRows(page, 'SELECT COUNT(*) AS n FROM habits')).toEqual([{ n: 0 }]);
    expect(await habitIntents(page)).toEqual([]);

    // (c) Retry once trigger is gone: persists exactly once.
    await runSql(page, `DROP TRIGGER ${CREATE_TRIGGER};`);
    await returnToApp(page);
    await goToTab(page, 'habits');
    await panel.getByRole('button', { name: 'Add habit', exact: true }).first().click();
    await dialog.getByLabel('Habit name').fill('Blocked habit');
    await dialog.getByLabel('Daily target value').fill('1');
    await dialog.getByRole('button', { name: 'Create Habit', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 10_000 });
    await expect(panel.getByText('Blocked habit', { exact: true }).first()).toBeVisible();

    expect(await queryRows(page, 'SELECT name FROM habits WHERE deleted_at IS NULL')).toEqual([
      { name: 'Blocked habit' },
    ]);
    expect(await habitIntents(page)).toEqual([{ operation: 'create' }]);
    await returnToApp(page);
  });

  test('a rejected remove keeps the confirmation modal open with an alert, leaves the row live, then retries once', async ({
    page,
  }) => {
    await seedHabit(page);
    await seedSql(
      page,
      `CREATE TRIGGER ${REMOVE_TRIGGER}
         BEFORE UPDATE ON habits
         WHEN NEW.deleted_at IS NOT NULL
         BEGIN SELECT RAISE(ABORT, 'remove-write-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'habits');
    await openRemoveConfirm(page);

    await page
      .getByRole('dialog', { name: 'Remove Habit' })
      .getByRole('button', { name: 'Remove Habit', exact: true })
      .click();

    // (a) Visible alert and confirmation dialog stays open.
    await expect(page.getByRole('alert').getByText('Could not remove habit')).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByRole('dialog', { name: 'Remove Habit' })).toBeVisible();
    await page.waitForTimeout(500);

    // (b) Durable truth: still live, no outbox intent.
    expect(
      await queryRows(page, `SELECT deleted_at FROM habits WHERE id = 'habit_wfail_probe'`),
    ).toEqual([{ deleted_at: null }]);
    expect(await habitIntents(page)).toEqual([]);

    // (c) Retry once trigger is gone: soft-deletes once with one outbox intent.
    await runSql(page, `DROP TRIGGER ${REMOVE_TRIGGER};`);
    await returnToApp(page);
    await goToTab(page, 'habits');
    await openRemoveConfirm(page);
    await page
      .getByRole('dialog', { name: 'Remove Habit' })
      .getByRole('button', { name: 'Remove Habit', exact: true })
      .click();
    await expect(page.getByRole('dialog', { name: 'Remove Habit' })).toBeHidden({
      timeout: 10_000,
    });
    await expect(
      page.locator('#sh-section-panel-habits').getByText(HABIT_NAME, { exact: true }),
    ).toHaveCount(0);

    const afterRetry = await queryRows(
      page,
      `SELECT deleted_at IS NOT NULL AS deleted FROM habits WHERE id = 'habit_wfail_probe'`,
    );
    expect(afterRetry).toEqual([{ deleted: 1 }]);
    expect(await habitIntents(page)).toEqual([{ operation: 'delete' }]);
    await returnToApp(page);
  });

  test('a rejected check-in announces an alert, leaves completions/outbox/rewards at zero, then retries once', async ({
    page,
  }) => {
    await seedHabit(page);
    await seedSql(
      page,
      `CREATE TRIGGER ${CHECKIN_TRIGGER}
         BEFORE INSERT ON habit_completions
         BEGIN SELECT RAISE(ABORT, 'checkin-write-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'habits');

    const panel = page.locator('#sh-section-panel-habits');
    const card = panel
      .getByRole('button', { name: new RegExp(`^Open ${HABIT_NAME} details\\.`) })
      .first()
      .locator('..');
    await card.getByRole('button', { name: 'Check In Today', exact: true }).click();

    await expect(page.getByRole('alert').getByText('Check-in failed')).toBeVisible({
      timeout: 10_000,
    });
    await expect(card.getByRole('button', { name: 'Check In Today', exact: true })).toBeVisible();
    await page.waitForTimeout(500);

    expect(
      await queryRows(
        page,
        'SELECT (SELECT COUNT(*) FROM habit_completions) AS completions, (SELECT COUNT(*) FROM sync_outbox) AS outbox, (SELECT COUNT(*) FROM gamification_events) AS rewards',
      ),
    ).toEqual([{ completions: 0, outbox: 0, rewards: 0 }]);

    await runSql(page, `DROP TRIGGER ${CHECKIN_TRIGGER};`);
    await returnToApp(page);
    await goToTab(page, 'habits');
    const retriedCard = panel
      .getByRole('button', { name: new RegExp(`^Open ${HABIT_NAME} details\\.`) })
      .first()
      .locator('..');
    await retriedCard.getByRole('button', { name: 'Check In Today', exact: true }).click();
    await expect(retriedCard.getByRole('button', { name: 'Completed', exact: true })).toBeVisible({
      timeout: 10_000,
    });

    expect(
      await queryRows(
        page,
        `SELECT count FROM habit_completions WHERE habit_id = 'habit_wfail_probe'`,
      ),
    ).toEqual([{ count: 1 }]);
    await returnToApp(page);
  });
});
