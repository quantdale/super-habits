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

  test('finishing habits says so in passing; finishing the whole day celebrates once', async ({
    page,
  }) => {
    const ts = '2026-08-10T08:00:00.000Z';
    await runSql(
      page,
      `INSERT INTO habits (id,name,target_per_day,category,icon,color,created_at,updated_at)
         VALUES ('habit_day','Stretch',1,'anytime','spa','#10B981','${ts}','${ts}');
       INSERT INTO todos (id,title,completed,priority,sort_order,created_at,updated_at)
         VALUES ('todo_day','Water plants',0,'normal',1,'${ts}','${ts}');`,
    );
    await returnToApp(page);
    await goToTab(page, 'overview');
    const today = page.locator('#sh-section-panel-overview');

    // Habits done, a task left: the message names the finished monument and blocks nothing.
    await today.getByRole('button', { name: 'Check in: Stretch', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText('All habits done!', { exact: true })).toBeVisible();
    await expect(page.getByText(/ is complete\. 1 task left\.$/)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(today.getByRole('heading', { name: 'Habits', exact: true })).toBeFocused();

    // The last item of the day may be a task; it still gets the full celebration.
    await today.getByRole('checkbox', { name: 'Complete Water plants' }).click();
    const celebration = page.getByRole('dialog');
    await expect(celebration.getByText('All done today!', { exact: true })).toBeVisible();
    await celebration.getByRole('button', { name: 'Celebrate', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(today.getByText('All done today', { exact: true })).toBeVisible();

    // Undoing and redoing the same habit does not open it again.
    await today.getByRole('button', { name: 'Undo check-in for Stretch', exact: true }).click();
    await today.getByRole('button', { name: 'Check in: Stretch', exact: true }).click();
    await expect(page.getByText('All done today!', { exact: true })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('the empty Habits card opens the habit editor in place', async ({ page }) => {
    const today = page.locator('#sh-section-panel-overview');
    const add = today.getByRole('button', { name: 'Add a habit', exact: true });
    await add.click();
    const editor = page.getByRole('dialog', { name: 'New Habit' });
    await expect(editor.getByLabel('Habit name')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(editor).toBeHidden();
    await expect(add).toBeFocused();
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
    const worldDialog = page.getByRole('dialog', { name: 'Themes' });
    await expect(worldDialog).toBeVisible({ timeout: 10_000 });
    const twilightOption = worldDialog.getByRole('button', {
      name: 'Twilight Ridge world theme',
      exact: true,
    });
    await expect(twilightOption).toHaveAttribute('aria-pressed', 'false');
    await twilightOption.click();
    await expect(twilightOption).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(() => page.evaluate(() => window.localStorage.getItem('superhabits.v3.worldTheme')))
      .toBe('obsidian');
    await worldDialog.getByRole('button', { name: 'Close Themes', exact: true }).click();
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
