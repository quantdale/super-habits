import { test, expect } from './fixtures';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { goToTab, openNewTodoModal, submitTodoModal } from './helpers/navigation';

test.describe('Recurring task lifecycle review', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'todos');
    await clearDatabase(page);
    await goToTab(page, 'todos');
  });

  test('completing an undated daily task does not recreate today on reload', async ({ page }) => {
    const ts = '2026-08-10T08:00:00.000Z';
    await runSql(
      page,
      `BEGIN;
       INSERT INTO todo_recurrence_series
         (id, title, notes, priority, created_at, updated_at, deleted_at)
       VALUES
         ('rec_review_1', 'Daily reload check', NULL, 'normal', '${ts}', '${ts}', NULL);
       INSERT INTO todos
         (id, title, notes, completed, completed_at, priority, due_date, recurrence, recurrence_id,
          recurrence_date_key, recurrence_touched, sort_order, created_at, updated_at, deleted_at)
       VALUES
         ('todo_review_1', 'Daily reload check', NULL, 0, NULL, 'normal', NULL, 'daily', 'rec_review_1',
          NULL, 0, 0, '${ts}', '${ts}', NULL);
       COMMIT;`,
    );
    await returnToApp(page);
    await goToTab(page, 'todos');
    const panel = page.locator('#sh-section-panel-todos');

    await panel.getByRole('checkbox', { name: 'Complete Daily reload check', exact: true }).click();
    await expect(panel.getByRole('button', { name: 'Completed (1)', exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect(panel.getByRole('button', { name: 'Today (1)', exact: true })).toBeVisible();

    await page.reload();
    await goToTab(page, 'todos');
    await expect(panel.getByRole('button', { name: 'Today (1)', exact: true })).toBeVisible();
    expect(
      await queryRows(
        page,
        'SELECT completed FROM todos WHERE deleted_at IS NULL ORDER BY completed',
      ),
    ).toEqual([{ completed: 0 }, { completed: 1 }]);
  });

  test("deleting today's recurring occurrence survives a reload", async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T02:00:00.000Z'));
    const panel = page.locator('#sh-section-panel-todos');
    await openNewTodoModal(page);
    await panel.getByPlaceholder('Add a task...', { exact: true }).fill('Reload sentinel');
    await submitTodoModal(page, { waitForClose: true });
    await expect(panel.getByText('Reload sentinel', { exact: true })).toBeVisible();

    const ts = '2026-11-15T02:00:00.000Z';
    await runSql(
      page,
      `BEGIN;
       INSERT INTO todo_recurrence_series
         (id, title, notes, priority, created_at, updated_at, deleted_at)
       VALUES
         ('rec_skip_1', 'Skip this daily copy', NULL, 'normal', '${ts}', '${ts}', NULL);
       INSERT INTO todos
         (id, title, notes, completed, completed_at, priority, due_date, recurrence, recurrence_id,
          recurrence_date_key, recurrence_touched, sort_order, created_at, updated_at, deleted_at)
       VALUES
         ('todo_skip_1', 'Skip this daily copy', NULL, 0, NULL, 'normal', '2026-11-15', 'daily', 'rec_skip_1',
          '2026-11-15', 0, 1, '${ts}', '${ts}', NULL);
       COMMIT;`,
    );
    await returnToApp(page);
    await goToTab(page, 'todos');
    await expect(panel.getByRole('button', { name: 'Today (2)', exact: true })).toBeVisible();

    await panel
      .getByRole('button', { name: 'Actions for Skip this daily copy', exact: true })
      .click();
    await panel.getByRole('button', { name: 'Delete Skip this daily copy', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Remove Task' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete Task', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 10_000 });
    await expect(panel.getByRole('button', { name: 'Today (1)', exact: true })).toBeVisible();

    await page.reload();
    await goToTab(page, 'todos');
    await expect(
      panel.getByRole('checkbox', { name: 'Complete Reload sentinel', exact: true }),
    ).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Today (1)', exact: true })).toBeVisible();
    expect(await queryRows(page, 'SELECT title FROM todos WHERE deleted_at IS NULL')).toEqual([
      { title: 'Reload sentinel' },
    ]);
    expect(
      await queryRows(
        page,
        "SELECT operation FROM sync_outbox WHERE entity='todos' ORDER BY operation",
      ),
    ).toEqual([{ operation: 'create' }, { operation: 'delete' }]);
  });
});
