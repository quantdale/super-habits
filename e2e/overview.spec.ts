import { test, expect } from './fixtures';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { goToTab } from './helpers/navigation';

/**
 * Direct Today (`SanctuaryHome`) coverage:
 *  1. Today's Tasks card surfaces real todos due today from SQLite and allows
 *     direct completion with row-oracle verification.
 *  2. Today's inline quick-add, full-list routes, and World skin selector
 *     work end-to-end and persist across a hard reload.
 */
test.describe('Overview dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'overview');
    await clearDatabase(page);
    await goToTab(page, 'overview');
  });

  test('next best action renders from a real todo due today', async ({ page }) => {
    const todayKey = await page.evaluate(() => {
      const date = new Date();
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      return `${date.getFullYear()}-${mm}-${dd}`;
    });
    await runSql(
      page,
      `INSERT INTO todos
         (id, title, notes, completed, completed_at, due_date, priority, sort_order,
          recurrence, recurrence_id, project_id, goal_id, created_at, updated_at, deleted_at)
       VALUES ('todo_e2e_nba', 'File taxes', NULL, 0, NULL, '${todayKey}', 'normal', 1,
               NULL, NULL, NULL, NULL, '2026-09-10T00:00:00.000Z', '2026-09-10T00:00:00.000Z', NULL)`,
    );
    await returnToApp(page);
    await goToTab(page, 'overview');

    await expect(page.getByRole('checkbox', { name: 'Complete File taxes' })).toBeVisible({
      timeout: 20_000,
    });

    const rows = await queryRows(
      page,
      `SELECT title, completed, due_date FROM todos WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([{ title: 'File taxes', completed: 0, due_date: todayKey }]);
  });

  test('Today inline quick-add, world surface persistence, and full-list routes work end-to-end', async ({
    page,
  }) => {
    // 1. Inline Today task quick-add persists to SQLite and survives reload.
    const inlineInput = page.getByPlaceholder('Add a task and press Enter...', { exact: true });
    await expect(inlineInput).toBeVisible({ timeout: 15_000 });
    await inlineInput.fill('Prepare studio notes');
    await inlineInput.press('Enter');
    await expect(page.getByRole('checkbox', { name: 'Complete Prepare studio notes' })).toBeVisible(
      { timeout: 15_000 },
    );

    // 2. World theme picker switches world surface and persists across reload.
    await page.getByRole('button', { name: 'Themes', exact: true }).click();
    const worldDialog = page.getByRole('dialog', { name: 'Choose Your World' });
    await expect(worldDialog).toBeVisible({ timeout: 10_000 });
    const twilightOption = worldDialog.getByRole('button', {
      name: 'Twilight Ridge world theme',
      exact: true,
    });
    await twilightOption.click();
    await expect
      .poll(() => page.evaluate(() => window.localStorage.getItem('superhabits.v3.worldTheme')))
      .toBe('obsidian');
    await worldDialog.getByRole('button', { name: 'Close World Picker', exact: true }).click();
    await expect(worldDialog).toBeHidden({ timeout: 10_000 });

    await page.reload({ waitUntil: 'load' });
    await expect(page.getByRole('checkbox', { name: 'Complete Prepare studio notes' })).toBeVisible(
      { timeout: 20_000 },
    );
    await expect(page.getByText('Twilight Ridge', { exact: true }).first()).toBeVisible();

    // 3. Each checklist opens its full studio; the count covers the whole list.
    await page.getByRole('button', { name: 'All habits, None yet', exact: true }).click();
    await expect(page.locator('#sh-section-panel-habits')).toBeVisible({ timeout: 15_000 });
    await goToTab(page, 'overview');
    await page.getByRole('button', { name: 'All tasks, 0 of 1 done, 1 open', exact: true }).click();
    await expect(
      page
        .locator('#sh-section-panel-todos')
        .getByRole('checkbox', { name: 'Complete Prepare studio notes' }),
    ).toBeVisible({ timeout: 15_000 });

    // Row oracle confirms the inline-captured task is durable in SQLite.
    const rows = await queryRows(
      page,
      `SELECT title, completed FROM todos WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([{ title: 'Prepare studio notes', completed: 0 }]);
  });
});
