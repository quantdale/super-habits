import { test, expect, type Page } from './fixtures';
import type { Locator } from '@playwright/test';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { seedSql } from './helpers/seed';
import { clickCaloriesAddEntry, fillCaloriesMacros } from './helpers/forms';
import { switchSection } from './helpers/oracles';

/**
 * Tier-2 silent-write honesty: Nutrition (Calories) writes on V2
 * (`FlavorKitchenScreen` + `SettingsCaloriesSection`).
 *
 * Contract per site, at the REAL SQLite boundary (`RAISE(ABORT)` triggers):
 *  a. the failure is VISIBLE and announced (`role="alert"`), and modals never
 *     close as if the write landed;
 *  b. the durable state and the rendered state stay at the PRE-TAP value —
 *     no row, no tombstone, no outbox intent, no reward minted;
 *  c. once the injected failure is removed, retrying from the UI succeeds
 *     exactly once.
 */

const GOAL_TRIGGER = 'wfail_calorie_goal_insert';

async function countRows(page: Page, sql: string): Promise<number> {
  const rows = await queryRows(page, sql);
  return Number(rows[0]?.n ?? -1);
}

/** Exactly one alert on the page, and nothing painted over it. */
async function expectOneVisibleAlert(page: Page, dialog: Locator, text: string): Promise<void> {
  const alert = dialog.getByRole('alert');
  await expect(alert).toContainText(text, { timeout: 10_000 });
  await expect(page.getByRole('alert')).toHaveCount(1);
  await expect(alert).toBeInViewport({ ratio: 1 });
  expect(
    await alert.evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      const top = document.elementFromPoint(x + width / 2, y + height / 2);
      return top !== null && el.contains(top);
    }),
  ).toBe(true);
}

function stepperInput(page: Page, label: string) {
  return page
    .getByText(label, { exact: true })
    .locator("xpath=ancestor::*[contains(@class,'mb-3')][1]//input")
    .first();
}

/**
 * Wait until the fire-and-forget reward write triggered by a successful meal
 * log commits, using the Passport XP pill as the in-app committed-row signal.
 */
async function settleRewards(page: Page): Promise<void> {
  await switchSection(page, 'momentum');
  const passport = page.locator('#sh-section-panel-momentum');
  await expect(passport.getByText(/LEVEL \d+ • [1-9]\d* XP/)).toBeVisible({ timeout: 15_000 });
}

test.describe('Calories write-failure honesty', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTab(page, 'calories');
    await clearDatabase(page);
    await goToTab(page, 'calories');
  });

  test('a rejected manual add stays in the modal with an alert, writes nothing, then adds once on retry', async ({
    page,
  }) => {
    await seedSql(
      page,
      `CREATE TRIGGER wfail_calorie_insert
         BEFORE INSERT ON calorie_entries
         BEGIN SELECT RAISE(ABORT, 'calorie-insert-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'calories');

    await fillCaloriesMacros(page, 'Blocked add', '10', '0', '0', '0');
    await clickCaloriesAddEntry(page);

    const dialog = page.getByRole('dialog', { name: 'Log food' });
    // (a) Visible + announced failure; the modal stays open with the typed draft.
    await expectOneVisibleAlert(page, dialog, 'That change was not saved. Try again.');
    await expect(dialog.getByLabel('Meal name')).toHaveValue('Blocked add');

    // (b) Nothing durable: no ledger row, no backup intent, no reward minted.
    expect(await countRows(page, 'SELECT COUNT(*) AS n FROM calorie_entries')).toBe(0);
    expect(
      await countRows(
        page,
        `SELECT COUNT(*) AS n FROM sync_outbox WHERE entity = 'calorie_entries'`,
      ),
    ).toBe(0);
    expect(await countRows(page, 'SELECT COUNT(*) AS n FROM gamification_events')).toBe(0);

    // (c) Retry after the failure is cleared logs exactly one entry.
    await runSql(page, 'DROP TRIGGER wfail_calorie_insert;');
    await returnToApp(page);
    await goToTab(page, 'calories');
    await fillCaloriesMacros(page, 'Blocked add', '10', '0', '0', '0');
    await clickCaloriesAddEntry(page);

    const panel = page.locator('#sh-section-panel-calories');
    await expect(panel.getByText('Blocked add', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
    await settleRewards(page);

    expect(await countRows(page, 'SELECT COUNT(*) AS n FROM calorie_entries')).toBe(1);
    expect(
      await countRows(
        page,
        `SELECT COUNT(*) AS n FROM sync_outbox
         WHERE entity = 'calorie_entries' AND operation = 'create'`,
      ),
    ).toBe(1);
    expect(
      await countRows(
        page,
        `SELECT COUNT(*) AS n FROM gamification_events WHERE event_kind = 'nutrition'`,
      ),
    ).toBe(1);
    await returnToApp(page);
  });

  test('a rejected entry delete keeps the confirmation modal open with an alert, leaves the row live, then tombstones once on retry', async ({
    page,
  }) => {
    await fillCaloriesMacros(page, 'Delete target', '20', '30', '10', '0');
    await clickCaloriesAddEntry(page);
    const panel = page.locator('#sh-section-panel-calories');
    await expect(panel.getByText('Delete target', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });

    await seedSql(
      page,
      `CREATE TRIGGER wfail_calorie_delete
         BEFORE UPDATE ON calorie_entries
         WHEN NEW.deleted_at IS NOT NULL
         BEGIN SELECT RAISE(ABORT, 'calorie-delete-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'calories');

    await panel.getByRole('button', { name: 'Remove Delete target', exact: true }).click();
    const confirmDialog = page.getByRole('dialog', { name: 'Remove Meal' });
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole('button', { name: 'Remove Meal', exact: true }).click();

    // (a) One announced error inside the confirmation, which stays open.
    await expectOneVisibleAlert(page, confirmDialog, 'Could not remove meal.');

    // (b) The row is still live in SQLite with no delete outbox intent.
    const stillLive = await queryRows(
      page,
      `SELECT deleted_at FROM calorie_entries WHERE food_name = 'Delete target'`,
    );
    expect(stillLive).toEqual([{ deleted_at: null }]);
    expect(
      await countRows(
        page,
        `SELECT COUNT(*) AS n FROM sync_outbox
         WHERE entity = 'calorie_entries' AND operation = 'delete'`,
      ),
    ).toBe(0);

    // (c) Retry tombstones exactly that row.
    await runSql(page, 'DROP TRIGGER wfail_calorie_delete;');
    await returnToApp(page);
    await goToTab(page, 'calories');
    await panel.getByRole('button', { name: 'Remove Delete target', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Remove Meal' })
      .getByRole('button', { name: 'Remove Meal', exact: true })
      .click();
    await expect(panel.getByRole('button', { name: /^Remove (?!one glass)/ })).toHaveCount(0, {
      timeout: 15_000,
    });

    const afterRetry = await queryRows(
      page,
      `SELECT deleted_at FROM calorie_entries WHERE food_name = 'Delete target'`,
    );
    expect(afterRetry).toHaveLength(1);
    expect(afterRetry[0]?.deleted_at).not.toBeNull();
    expect(
      await countRows(
        page,
        `SELECT COUNT(*) AS n FROM sync_outbox
         WHERE entity = 'calorie_entries' AND operation = 'delete'`,
      ),
    ).toBe(1);
    await returnToApp(page);
  });

  test('a rejected pantry log announces the failure, leaves the day total alone, then logs once on retry', async ({
    page,
  }) => {
    await seedSql(
      page,
      `CREATE TRIGGER wfail_calorie_quick_insert
         BEFORE INSERT ON calorie_entries
         BEGIN SELECT RAISE(ABORT, 'calorie-quick-insert-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'calories');

    const panel = page.locator('#sh-section-panel-calories');
    await panel.getByRole('button', { name: 'Browse the food pantry', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Log food' })
      .getByText('Avocado Toast & Poached Egg', { exact: true })
      .first()
      .click();

    // (a) One announced message naming the food; (b) hero stays at 0 / 2,000 kcal, nothing written.
    await expectOneVisibleAlert(
      page,
      page.getByRole('dialog', { name: 'Log food' }),
      'Couldn’t log Avocado Toast & Poached Egg.',
    );
    await expect(panel.getByText('0 / 2,000 kcal')).toBeVisible();
    expect(await countRows(page, 'SELECT COUNT(*) AS n FROM calorie_entries')).toBe(0);
    expect(
      await countRows(
        page,
        `SELECT COUNT(*) AS n FROM sync_outbox WHERE entity = 'calorie_entries'`,
      ),
    ).toBe(0);

    // (c) Retry logs exactly once.
    await runSql(page, 'DROP TRIGGER wfail_calorie_quick_insert;');
    await returnToApp(page);
    await goToTab(page, 'calories');
    await panel.getByRole('button', { name: 'Browse the food pantry', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Log food' })
      .getByText('Avocado Toast & Poached Egg', { exact: true })
      .first()
      .click();
    await expect(panel.getByText('420 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });

    expect(await countRows(page, 'SELECT COUNT(*) AS n FROM calorie_entries')).toBe(1);
    await returnToApp(page);
  });

  test('a pantry failure stays on screen while the next queued food is logged', async ({
    page,
  }) => {
    const blocked = 'Avocado Toast & Poached Egg';
    await seedSql(
      page,
      `CREATE TRIGGER wfail_calorie_one_food
         BEFORE INSERT ON calorie_entries WHEN NEW.food_name = '${blocked}'
         BEGIN SELECT RAISE(ABORT, 'calorie-insert-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'calories');
    const panel = page.locator('#sh-section-panel-calories');
    await panel.getByRole('button', { name: 'Browse the food pantry', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Log food' });
    // Both taps land before the first save settles.
    await dialog.getByText('Buttermilk Pancakes', { exact: true }).first().waitFor();
    await dialog.evaluate((el, name) => {
      for (const food of [name, 'Buttermilk Pancakes']) {
        el.querySelector<HTMLElement>(`[aria-label^="Log ${food} to"]`)!.click();
      }
    }, blocked);

    await expect(dialog.getByText(/^Logged Buttermilk Pancakes to /)).toBeVisible({
      timeout: 15_000,
    });
    await expectOneVisibleAlert(page, dialog, `Couldn’t log ${blocked}.`);
    await expect(panel.getByText('520 / 2,000 kcal')).toBeVisible();
    expect(await queryRows(page, 'SELECT food_name FROM calorie_entries')).toEqual([
      { food_name: 'Buttermilk Pancakes' },
    ]);
    await returnToApp(page);
  });

  test('a pantry failure that lands after the dialog closes is still announced', async ({
    page,
  }) => {
    await seedSql(
      page,
      `CREATE TRIGGER wfail_calorie_late
         BEFORE INSERT ON calorie_entries
         BEGIN SELECT RAISE(ABORT, 'calorie-insert-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'calories');
    await page.getByRole('button', { name: 'Browse the food pantry', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Log food' });
    await dialog.getByText('Buttermilk Pancakes', { exact: true }).first().waitFor();
    await dialog.evaluate((el) => {
      el.querySelector<HTMLElement>('[aria-label^="Log Buttermilk Pancakes to"]')!.click();
      el.querySelector<HTMLElement>('[aria-label="Close Log food"]')!.click();
    });
    await expect(page.getByRole('alert')).toContainText('Couldn’t log Buttermilk Pancakes', {
      timeout: 10_000,
    });
    await expect(page.getByRole('alert')).toHaveCount(1);
    await expect(dialog).toBeHidden();
  });

  test('the meal-log failure alert fits a 360 px phone modal without overflowing', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await seedSql(
      page,
      `CREATE TRIGGER wfail_calorie_insert_narrow
         BEFORE INSERT ON calorie_entries
         BEGIN SELECT RAISE(ABORT, 'calorie-insert-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'calories');

    await fillCaloriesMacros(page, 'Narrow roll', '8', '20', '6', '2');
    await clickCaloriesAddEntry(page);

    const dialog = page.getByRole('dialog', { name: 'Log food' });
    const alert = dialog.getByRole('alert');
    await expect(alert).toBeVisible({ timeout: 10_000 });
    const geometry = await alert.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return {
        left: rect.left,
        right: rect.right,
        overflowsX: el.scrollWidth > el.clientWidth + 1,
      };
    });
    expect(geometry.overflowsX).toBe(false);
    expect(geometry.left).toBeGreaterThanOrEqual(0);
    expect(geometry.right).toBeLessThanOrEqual(360);
    await expect(dialog.getByLabel('Meal name')).toHaveValue('Narrow roll');
  });

  test('a rejected calorie-goal save in Settings shows an alert, keeps the old goal, then saves once on retry', async ({
    page,
  }) => {
    await seedSql(
      page,
      `CREATE TRIGGER ${GOAL_TRIGGER}
         BEFORE INSERT ON app_meta
         WHEN NEW.key = 'calorie_goal'
         BEGIN SELECT RAISE(ABORT, 'calorie-goal-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'calories');

    await page
      .getByRole('button', { name: /^(Open )?settings$/i })
      .first()
      .click();
    const heading = page.getByText('Daily calorie and macro goals', { exact: true });
    await expect(heading).toBeVisible({ timeout: 15_000 });
    await heading.scrollIntoViewIfNeeded();
    await expect(
      page.getByText('2000 kcal, 150g protein, 200g carbs, 65g fats.', { exact: true }),
    ).toBeVisible({ timeout: 15_000 });

    await stepperInput(page, 'Calories (kcal)').fill('1500');
    await page.getByRole('button', { name: 'Save nutrition defaults', exact: true }).click();

    // (a) Alert visible, draft kept; (b) old goal intact in DB & UI.
    await expect(
      page.getByText('Unable to save nutrition defaults right now.', { exact: true }),
    ).toBeVisible({ timeout: 10_000 });
    await expect(stepperInput(page, 'Calories (kcal)')).toHaveValue('1500');
    await page.getByRole('button', { name: 'Close settings', exact: true }).click();
    await switchSection(page, 'calories');
    await expect(
      page.locator('#sh-section-panel-calories').getByText('0 / 2,000 kcal'),
    ).toBeVisible();
    expect(
      await countRows(page, "SELECT COUNT(*) AS n FROM app_meta WHERE key = 'calorie_goal'"),
    ).toBe(0);

    // (c) Retry persists the goal once; Nutrition reads the new value.
    await runSql(page, `DROP TRIGGER ${GOAL_TRIGGER};`);
    await returnToApp(page);
    await goToTab(page, 'calories');
    await page
      .getByRole('button', { name: /^(Open )?settings$/i })
      .first()
      .click();
    await heading.scrollIntoViewIfNeeded();
    await expect(
      page.getByText('2000 kcal, 150g protein, 200g carbs, 65g fats.', { exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    await stepperInput(page, 'Calories (kcal)').fill('1500');
    await page.getByRole('button', { name: 'Save nutrition defaults', exact: true }).click();
    await expect(
      page.getByText('1500 kcal, 150g protein, 200g carbs, 65g fats.', { exact: true }),
    ).toBeVisible({ timeout: 15_000 });

    await page.getByRole('button', { name: 'Close settings', exact: true }).click();
    await switchSection(page, 'calories');
    await expect(
      page.locator('#sh-section-panel-calories').getByText('0 / 1,500 kcal'),
    ).toBeVisible({
      timeout: 15_000,
    });

    const stored = await queryRows(page, "SELECT value FROM app_meta WHERE key = 'calorie_goal'");
    expect(stored).toHaveLength(1);
    expect(JSON.parse(String(stored[0]?.value))).toMatchObject({ calories: 1500 });
    await returnToApp(page);
  });
});
