import { test, expect } from './fixtures';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { goToTab } from './helpers/navigation';

test.describe('Recurring task lifecycle review', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'todos');
    await clearDatabase(page);
    await goToTab(page, 'todos');
  });

  test('series template update preserves completed historical occurrence title', async ({
    page,
  }) => {
    const ts = '2026-08-10T08:00:00.000Z';
    await runSql(
      page,
      `BEGIN;
       INSERT INTO todo_recurrence_series
         (id, title, notes, priority, created_at, updated_at, deleted_at)
       VALUES
         ('rec_hist_1', 'Future daily title', NULL, 'normal', '${ts}', '${ts}', NULL);
       INSERT INTO todos
         (id, title, notes, completed, completed_at, priority, due_date, recurrence, recurrence_id,
          recurrence_date_key, recurrence_touched, sort_order, created_at, updated_at, deleted_at)
       VALUES
         ('todo_hist_1', 'Historical daily title', NULL, 0, NULL, 'normal', NULL, 'daily', 'rec_hist_1',
          NULL, 0, 0, '${ts}', '${ts}', NULL);
       COMMIT;`,
    );
    await returnToApp(page);
    await goToTab(page, 'todos');
    const panel = page.locator('#sh-section-panel-todos');

    // Completing today's copy preserves its historical title and spawns the next copy from the updated series template.
    await panel
      .getByRole('checkbox', { name: 'Complete Historical daily title', exact: true })
      .click();
    await expect(panel.getByRole('button', { name: 'Completed (1)', exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect(panel.getByRole('button', { name: 'Today (1)', exact: true })).toBeVisible();
    await expect(
      panel.getByRole('checkbox', { name: 'Complete Future daily title', exact: true }),
    ).toBeVisible();

    // Completed view still holds the untouched historical occurrence.
    await panel.getByRole('button', { name: 'Completed (1)', exact: true }).click();
    await expect(
      panel.getByRole('checkbox', { name: 'Reopen Historical daily title', exact: true }),
    ).toBeVisible();

    expect(
      await queryRows(
        page,
        'SELECT title, completed FROM todos WHERE deleted_at IS NULL ORDER BY completed DESC',
      ),
    ).toEqual([
      { title: 'Historical daily title', completed: 1 },
      { title: 'Future daily title', completed: 0 },
    ]);
  });
});
