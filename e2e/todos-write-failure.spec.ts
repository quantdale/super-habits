import { test, expect, type Page } from './fixtures';
import { goToTab, openNewTodoModal, submitTodoModal } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp } from './helpers/dbHarness';
import { seedSql } from './helpers/seed';
import { installClock } from './helpers/clock';

/**
 * Tier-2 silent-write honesty: To Do row actions on V2 `QuestBoardScreen`.
 *
 * A rejected LOCAL write (SQLite `RAISE(ABORT)` trigger) must never look like a
 * tap that quietly did nothing:
 *  a. the failure is visible and announced via `role="alert"`;
 *  b. the row and durable state stay at the pre-tap value (no optimistic
 *     completion, no tombstone, no outbox intent, no reward minted);
 *  c. once the injected failure is removed, retrying from the UI succeeds once.
 */

const TOGGLE_TRIGGER = 'wfail_todo_toggle';
const DELETE_TRIGGER = 'wfail_todo_delete';

async function openDeleteConfirm(page: Page, title: string) {
  const panel = page.locator('#sh-section-panel-todos');
  await panel
    .getByRole('button', { name: `Actions for ${title}`, exact: true })
    .first()
    .click();
  await panel
    .getByRole('button', { name: `Delete ${title}`, exact: true })
    .first()
    .click();
  const dialog = page.getByRole('dialog', { name: 'Remove Task' });
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  return dialog;
}

test.describe('To Do write-failure honesty', () => {
  test.beforeEach(async ({ page }) => {
    await installClock(page, '2026-10-19T10:00:00+08:00');
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTab(page, 'todos');
    await clearDatabase(page);
    await goToTab(page, 'todos');
  });

  test('a rejected complete leaves the row pending, announces it, and the retry completes once', async ({
    page,
  }) => {
    const panel = page.locator('#sh-section-panel-todos');
    await openNewTodoModal(page);
    await panel.getByPlaceholder('Add a task...', { exact: true }).fill('Blocked complete');
    await submitTodoModal(page, { waitForClose: true });
    await expect(
      panel.getByRole('checkbox', { name: 'Complete Blocked complete', exact: true }).first(),
    ).toBeVisible();

    await seedSql(
      page,
      `CREATE TRIGGER ${TOGGLE_TRIGGER}
         BEFORE UPDATE ON todos
         WHEN NEW.completed = 1 AND OLD.completed = 0
         BEGIN SELECT RAISE(ABORT, 'That task could not be updated. Try again.'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'todos');

    const control = panel
      .getByRole('checkbox', { name: 'Complete Blocked complete', exact: true })
      .first();
    await expect(control).not.toBeChecked();
    await control.click();

    // (a) Visible + accessible alert surface.
    await expect(page.getByRole('alert').getByText('Could not update task')).toBeVisible({
      timeout: 10_000,
    });
    // (b) The row is still pending in the UI, not optimistically completed.
    await expect(control).not.toBeChecked();
    await expect(panel.getByRole('button', { name: 'Completed (0)', exact: true })).toBeVisible();
    await page.waitForTimeout(500);

    const afterFailure = await queryRows(
      page,
      `SELECT completed FROM todos WHERE title = 'Blocked complete' AND deleted_at IS NULL`,
    );
    expect(afterFailure).toEqual([{ completed: 0 }]);
    const intentsAfterFailure = await queryRows(
      page,
      `SELECT COUNT(*) AS n FROM sync_outbox WHERE entity = 'todos' AND operation = 'update'`,
    );
    expect(Number(intentsAfterFailure[0]?.n ?? -1)).toBe(0);
    const rewardsAfterFailure = await queryRows(
      page,
      'SELECT COUNT(*) AS n FROM gamification_events',
    );
    expect(Number(rewardsAfterFailure[0]?.n ?? -1)).toBe(0);

    // (c) Clear trigger; retry completes once.
    await seedSql(page, `DROP TRIGGER ${TOGGLE_TRIGGER};`);
    await returnToApp(page);
    await goToTab(page, 'todos');
    const retried = panel
      .getByRole('checkbox', { name: 'Complete Blocked complete', exact: true })
      .first();
    await retried.click();

    const completedChip = panel.getByRole('button', { name: 'Completed (1)', exact: true });
    await expect(completedChip).toBeVisible({ timeout: 10_000 });
    await completedChip.click();
    const completedCheckbox = panel
      .getByRole('checkbox', { name: 'Reopen Blocked complete', exact: true })
      .first();
    await expect(completedCheckbox).toBeVisible();
    await expect
      .soft(completedCheckbox, 'V2 a11y: completed role="checkbox" must expose aria-checked="true"')
      .toHaveAttribute('aria-checked', 'true');
    await expect(
      panel.getByRole('checkbox', { name: 'Complete Blocked complete', exact: true }),
    ).toHaveCount(0);

    // Wait for async reward commit before navigating to the DB harness.
    await page.waitForTimeout(600);

    const afterRetry = await queryRows(
      page,
      `SELECT completed FROM todos WHERE title = 'Blocked complete' AND deleted_at IS NULL`,
    );
    expect(afterRetry).toEqual([{ completed: 1 }]);
    const intentsAfterRetry = await queryRows(
      page,
      `SELECT operation FROM sync_outbox WHERE entity = 'todos' AND operation = 'update'`,
    );
    expect(intentsAfterRetry).toEqual([{ operation: 'update' }]);
    const rewardsAfterRetry = await queryRows(
      page,
      'SELECT COUNT(*) AS n FROM gamification_events',
    );
    expect(Number(rewardsAfterRetry[0]?.n ?? -1)).toBe(1);
    await returnToApp(page);
  });

  test('a rejected delete keeps the task visible and live, then the retry tombstones once', async ({
    page,
  }) => {
    const panel = page.locator('#sh-section-panel-todos');
    await openNewTodoModal(page);
    await panel.getByPlaceholder('Add a task...', { exact: true }).fill('Blocked delete');
    await submitTodoModal(page, { waitForClose: true });
    await expect(panel.getByText('Blocked delete', { exact: true }).first()).toBeVisible();

    await seedSql(
      page,
      `CREATE TRIGGER ${DELETE_TRIGGER}
         BEFORE UPDATE ON todos
         WHEN NEW.deleted_at IS NOT NULL
         BEGIN SELECT RAISE(ABORT, 'Could not delete that task. Try again.'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'todos');

    const confirmDialog = await openDeleteConfirm(page, 'Blocked delete');
    await confirmDialog.getByRole('button', { name: 'Delete Task', exact: true }).click();

    // (a) Visible alert + modal stays open; (b) task remains live.
    await expect(page.getByRole('alert').getByText('Could not delete task')).toBeVisible({
      timeout: 10_000,
    });
    await expect(confirmDialog).toBeVisible();
    await page.waitForTimeout(500);

    const stillLive = await queryRows(
      page,
      `SELECT deleted_at FROM todos WHERE title = 'Blocked delete'`,
    );
    expect(stillLive).toEqual([{ deleted_at: null }]);
    const deleteIntentsAfterFailure = await queryRows(
      page,
      `SELECT COUNT(*) AS n FROM sync_outbox WHERE entity = 'todos' AND operation = 'delete'`,
    );
    expect(Number(deleteIntentsAfterFailure[0]?.n ?? -1)).toBe(0);

    // (c) Retry after trigger is dropped soft-deletes once.
    await seedSql(page, `DROP TRIGGER ${DELETE_TRIGGER};`);
    await returnToApp(page);
    await goToTab(page, 'todos');
    const retryDialog = await openDeleteConfirm(page, 'Blocked delete');
    await retryDialog.getByRole('button', { name: 'Delete Task', exact: true }).click();
    await expect(retryDialog).toBeHidden({ timeout: 10_000 });
    await expect(panel.getByText('Blocked delete', { exact: true })).toHaveCount(0);
    await expect(panel.getByText('Crisp & clear!', { exact: true })).toBeVisible();

    const afterRetry = await queryRows(
      page,
      `SELECT deleted_at FROM todos WHERE title = 'Blocked delete'`,
    );
    expect(afterRetry).toHaveLength(1);
    expect(afterRetry[0]?.deleted_at).not.toBeNull();
    const intentsAfterRetry = await queryRows(
      page,
      `SELECT operation FROM sync_outbox WHERE entity = 'todos' AND operation = 'delete'`,
    );
    expect(intentsAfterRetry).toEqual([{ operation: 'delete' }]);
    await returnToApp(page);
  });
});
