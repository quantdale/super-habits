import { test, expect } from './fixtures';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { goToTab, openNewTodoModal, submitTodoModal } from './helpers/navigation';

test.describe('Task instance notes', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'todos');
    await clearDatabase(page);
    await goToTab(page, 'todos');
  });

  test('capturing a task with optional notes persists and survives reload', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-todos');
    await openNewTodoModal(page);
    await panel.getByPlaceholder('Add a task...', { exact: true }).fill('Task with note');
    await panel
      .getByPlaceholder('Optional note...', { exact: true })
      .fill('Keep these instructions');
    await submitTodoModal(page, { waitForClose: true });

    await expect(panel.getByText('Task with note', { exact: true })).toBeVisible();
    await expect(panel.getByText('Keep these instructions', { exact: true })).toBeVisible();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await goToTab(page, 'todos');
    await expect(panel.getByText('Keep these instructions', { exact: true })).toBeVisible();

    expect(
      await queryRows(page, 'SELECT title, notes FROM todos WHERE deleted_at IS NULL'),
    ).toEqual([{ title: 'Task with note', notes: 'Keep these instructions' }]);
  });

  test('completing a recurring occurrence with cleared instance notes spawns next copy from series template notes', async ({
    page,
  }) => {
    const ts = '2026-08-10T08:00:00.000Z';
    await runSql(
      page,
      `BEGIN;
       INSERT INTO todo_recurrence_series
         (id, title, notes, priority, created_at, updated_at, deleted_at)
       VALUES
         ('rec_notes_1', 'Clear instance notes', 'Keep only in the series template', 'normal', '${ts}', '${ts}', NULL);
       INSERT INTO todos
         (id, title, notes, completed, completed_at, priority, due_date, recurrence, recurrence_id,
          recurrence_date_key, recurrence_touched, sort_order, created_at, updated_at, deleted_at)
       VALUES
         ('todo_notes_1', 'Clear instance notes', '', 0, NULL, 'normal', NULL, 'daily', 'rec_notes_1',
          NULL, 1, 0, '${ts}', '${ts}', NULL);
       COMMIT;`,
    );
    await returnToApp(page);
    await goToTab(page, 'todos');
    const panel = page.locator('#sh-section-panel-todos');

    // Today's instance has cleared notes while the series template keeps its note.
    await expect(panel.getByText('Clear instance notes', { exact: true })).toBeVisible();
    await expect(panel.getByText('Keep only in the series template', { exact: true })).toHaveCount(
      0,
    );

    // Completing today's copy spawns the next copy inheriting the series template note.
    await panel
      .getByRole('checkbox', { name: 'Complete Clear instance notes', exact: true })
      .click();
    await expect(panel.getByRole('button', { name: 'Completed (1)', exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect(
      panel.getByText('Keep only in the series template', { exact: true }),
    ).toBeVisible();

    expect(
      await queryRows(
        page,
        'SELECT completed, notes FROM todos WHERE deleted_at IS NULL ORDER BY completed DESC',
      ),
    ).toEqual([
      { completed: 1, notes: '' },
      { completed: 0, notes: 'Keep only in the series template' },
    ]);
    expect(
      await queryRows(page, 'SELECT notes FROM todo_recurrence_series WHERE deleted_at IS NULL'),
    ).toEqual([{ notes: 'Keep only in the series template' }]);
  });
});
