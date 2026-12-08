import { test, expect } from './fixtures';
import { goToTab, openNewTodoModal, submitTodoModal } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows } from './helpers/dbHarness';
import { clickSwipeDeleteAction, swipeLeftToRevealRowActions } from './helpers/gestures';

test.describe('Todos', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'todos');
    await clearDatabase(page);
    await goToTab(page, 'todos');
  });

  test('shows empty state when no todos exist', async ({ page }) => {
    await expect(page.getByText('No pending tasks', { exact: true }).last()).toBeVisible();
  });

  test('does not add todo with empty title', async ({ page }) => {
    await openNewTodoModal(page);
    await submitTodoModal(page);
    await expect(page.getByText('No pending tasks', { exact: true }).last()).toBeVisible();
  });

  test('adds a new todo', async ({ page }) => {
    await openNewTodoModal(page);
    await page.getByPlaceholder(/Add a task/i).fill('Buy groceries');
    await submitTodoModal(page);
    await expect(page.getByText('Buy groceries')).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT title, completed FROM todos WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([{ title: 'Buy groceries', completed: 0 }]);
  });

  test('completes a todo', async ({ page }) => {
    await openNewTodoModal(page);
    await page.getByPlaceholder(/Add a task/i).fill('Read a book');
    await submitTodoModal(page);
    const completionControl = page.getByRole('checkbox', { name: 'Mark complete: Read a book' });
    await expect(completionControl).toBeVisible();
    await expect(completionControl).toHaveAttribute('aria-checked', 'false');
    await completionControl.click();
    const showCompleted = page.getByRole('button', { name: 'Show completed tasks' });
    await expect(showCompleted).toBeVisible();
    await showCompleted.click();
    // The completed row can mount in more than one surface container once
    // completed tasks are shown; assert the first instance's state.
    await expect(
      page.getByRole('checkbox', { name: 'Mark incomplete: Read a book' }).first(),
    ).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByText('Read a book').first()).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT title, completed FROM todos WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([{ title: 'Read a book', completed: 1 }]);
  });

  test('deletes a todo', async ({ page }) => {
    await openNewTodoModal(page);
    await page.getByPlaceholder(/Add a task/i).fill('Delete me');
    await submitTodoModal(page);
    await expect(page.getByText('Delete me')).toBeVisible();
    await swipeLeftToRevealRowActions(page, 'Delete me');
    await clickSwipeDeleteAction(page, 'Delete me');
    // Swipe Delete opens the shared confirmation dialog; deleting requires an
    // explicit confirm there.
    const deleteDialog = page.getByRole('dialog');
    await expect(deleteDialog.getByText('Delete "Delete me"?')).toBeVisible();
    await deleteDialog.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByText('Delete me', { exact: true })).not.toBeVisible();

    const rows = await queryRows(page, `SELECT deleted_at FROM todos`);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.deleted_at).not.toBeNull();
  });

  test('todo persists after hard reload', async ({ page }) => {
    await openNewTodoModal(page);
    await page.getByPlaceholder(/Add a task/i).fill('Persistent todo');
    await submitTodoModal(page);
    await expect(page.getByText('Persistent todo').filter({ visible: true }).last()).toBeVisible();

    await page.reload();
    await page.waitForLoadState('load');
    await goToTab(page, 'todos');

    await expect(page.getByText('Persistent todo').filter({ visible: true }).last()).toBeVisible();
  });

  test('completing a linked source todo completes the target todo', async ({ page }) => {
    await openNewTodoModal(page);
    await page.getByPlaceholder(/Add a task/i).fill('Linked target task');
    await submitTodoModal(page);
    await expect(
      page.getByText('Linked target task').filter({ visible: true }).last(),
    ).toBeVisible();

    await openNewTodoModal(page);
    await page.getByPlaceholder(/Add a task/i).fill('Linked source task');

    await page.getByText('Add linked action', { exact: true }).locator('..').click({ force: true });
    await expect(page.getByText('Task completed', { exact: true })).toBeVisible();
    await expect(page.getByText('Complete target task', { exact: true })).toHaveCount(0);

    await page.getByText('Task completed', { exact: true }).click({ force: true });
    const editorDialog = page.getByRole('dialog');
    await editorDialog.getByText('Todos', { exact: true }).click({ force: true });
    await editorDialog
      .getByText('Choose target item', { exact: true })
      .locator('..')
      .click({ force: true });

    const targetPickerDialog = page
      .getByRole('dialog')
      .filter({ hasText: 'Linked Actions target picker' });
    await targetPickerDialog
      .getByText('Linked target task', { exact: true })
      .click({ force: true });
    await targetPickerDialog
      .getByText('Use existing task', { exact: true })
      .locator('..')
      .click({ force: true });
    await page.getByText('Complete target task', { exact: true }).click({ force: true });
    await submitTodoModal(page);

    await page
      .getByRole('checkbox', { name: 'Mark complete: Linked source task' })
      .click({ force: true });
    await expect(page.getByText(/Completed Linked target task\./i)).toBeVisible();
    await expect(
      page.getByText('No pending tasks', { exact: true }).filter({ visible: true }).last(),
    ).toBeVisible();

    // Row oracle: completing the source completed the linked target too.
    const rows = await queryRows(
      page,
      `SELECT title, completed FROM todos WHERE deleted_at IS NULL ORDER BY created_at ASC`,
    );
    expect(rows).toEqual([
      { title: 'Linked target task', completed: 1 },
      { title: 'Linked source task', completed: 1 },
    ]);
  });

  test('recurring todos show linked-actions disabled message', async ({ page }) => {
    await openNewTodoModal(page);
    await page.getByPlaceholder(/Add a task/i).fill('Recurring source todo');
    await page.getByText('Repeat daily', { exact: true }).click({ force: true });

    await expect(
      page.getByText(
        "Linked actions attach to one task copy, and each day's repeat is a new copy \u2014 recurring tasks can't be sources yet.",
        { exact: true },
      ),
    ).toBeVisible();
  });

  test('recurring series: template edit preserves history; stop ends the series', async ({
    page,
  }) => {
    await openNewTodoModal(page);
    await page.getByPlaceholder(/Add a task/i).fill('Daily stretch');
    await page.getByText('Repeat daily', { exact: true }).click({ force: true });
    await submitTodoModal(page);
    await expect(page.getByText('Daily stretch').filter({ visible: true }).last()).toBeVisible();

    // Completing today's copy spawns the next daily copy.
    await page
      .getByRole('checkbox', { name: 'Mark complete: Daily stretch' })
      .first()
      .click({ force: true });
    await expect(page.getByText('Daily stretch').filter({ visible: true }).last()).toBeVisible();
    // Wait for the post-completion refresh: the remaining visible copy must
    // be the spawned pending one (1 open / 1 completed), not a stale row.
    await expect(page.getByText('1 open', { exact: true })).toBeVisible();
    await expect(page.getByText('1 completed', { exact: true })).toBeVisible();

    // Series-scope rename on the pending copy: history keeps the old title.
    await page.getByLabel('More actions for Daily stretch').first().click({ force: true });
    await page.getByRole('button', { name: 'Edit', exact: true }).click({ force: true });
    await expect(page.getByText('This & future tasks', { exact: true })).toBeVisible();
    await page.getByText('This & future tasks', { exact: true }).click({ force: true });
    await page.getByPlaceholder(/Add a task/i).fill('Morning stretch');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click({ force: true });
    await expect(page.getByText('Morning stretch').filter({ visible: true }).last()).toBeVisible();
    await expect(page.getByText('Daily stretch', { exact: true })).not.toBeVisible();
    const completedTab = page.getByRole('button', { name: 'Completed', exact: true });
    const allTab = page.getByRole('button', { name: 'All', exact: true });
    await completedTab.click();
    await expect(completedTab).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Daily stretch').filter({ visible: true }).last()).toBeVisible();
    await allTab.click();
    await expect(allTab).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Morning stretch').filter({ visible: true }).last()).toBeVisible();

    // Stopping removes the future copy without touching completed history.
    await page.getByLabel('More actions for Morning stretch').first().click({ force: true });
    await page.getByRole('button', { name: 'Edit', exact: true }).click({ force: true });
    await page.getByText('Stop repeating (keeps history)', { exact: true }).click({ force: true });
    const stopDialog = page.getByRole('dialog');
    await expect(stopDialog.getByText(/will stop creating new daily copies/)).toBeVisible();
    await stopDialog.getByRole('button', { name: 'Stop repeating', exact: true }).click();
    await expect(page.getByText('No pending tasks', { exact: true }).last()).toBeVisible();
    await completedTab.click();
    await expect(completedTab).toHaveAttribute('aria-pressed', 'true');
    await expect(
      page.getByRole('checkbox', { name: 'Mark incomplete: Daily stretch' }).first(),
    ).toBeVisible();

    // Row oracle: completed history keeps its original title, and the stopped
    // future copy is tombstoned — no live pending row remains.
    const live = await queryRows(
      page,
      `SELECT title, completed FROM todos WHERE deleted_at IS NULL ORDER BY created_at ASC`,
    );
    expect(live).toEqual([{ title: 'Daily stretch', completed: 1 }]);
    const stopped = await queryRows(
      page,
      `SELECT title FROM todos WHERE deleted_at IS NOT NULL ORDER BY created_at ASC`,
    );
    expect(stopped).toEqual([{ title: 'Morning stretch' }]);
  });

  test('an undated daily series does not spawn a duplicate copy on reload', async ({ page }) => {
    // Starting a daily series without typing a due date stores due_date = NULL.
    // The rollover scan can only match coverage by due date, so an undated live
    // copy looked permanently missing and the first load of each day appended
    // another pending duplicate (2 open, then 3, then 4 …) of the same task.
    await openNewTodoModal(page);
    await page.getByPlaceholder(/Add a task/i).fill('Daily undated');
    await page.getByText('Repeat daily', { exact: true }).click({ force: true });
    await submitTodoModal(page);
    await expect(page.getByText('Daily undated').filter({ visible: true }).last()).toBeVisible();
    await expect(page.getByText('1 open', { exact: true })).toBeVisible();

    await page.reload();
    await page.waitForLoadState('load');
    await goToTab(page, 'todos');

    // Still exactly one pending copy — not a second row for the same series.
    await expect(page.getByText('Daily undated').filter({ visible: true }).last()).toBeVisible();
    await expect(page.getByText('1 open', { exact: true })).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT due_date, completed FROM todos WHERE deleted_at IS NULL ORDER BY created_at ASC`,
    );
    expect(rows).toEqual([{ due_date: null, completed: 0 }]);
  });

  test('completing an undated daily copy still spawns the next copy', async ({ page }) => {
    // Regression guard for the duplicate fix: coverage by an undated row must be
    // PENDING-only. A completed undated copy that counted as coverage would
    // silence the chain forever and no new daily copy would ever appear.
    await openNewTodoModal(page);
    await page.getByPlaceholder(/Add a task/i).fill('Daily undated done');
    await page.getByText('Repeat daily', { exact: true }).click({ force: true });
    await submitTodoModal(page);
    await expect(
      page.getByText('Daily undated done').filter({ visible: true }).last(),
    ).toBeVisible();

    await page
      .getByRole('checkbox', { name: 'Mark complete: Daily undated done' })
      .first()
      .click({ force: true });

    // Completing today's copy mints tomorrow's: the series keeps moving.
    await expect(page.getByText('1 completed', { exact: true })).toBeVisible();
    await expect(page.getByText('1 open', { exact: true })).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT due_date, completed FROM todos WHERE deleted_at IS NULL ORDER BY completed DESC`,
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ due_date: null, completed: 1 });
    expect(rows[1]?.completed).toBe(0);
    expect(rows[1]?.due_date).not.toBeNull();
  });

  test('reopening a completed daily copy removes the copy its completion spawned', async ({
    page,
  }) => {
    await openNewTodoModal(page);
    await page.getByPlaceholder(/Add a task/i).fill('Daily review');
    await page.getByText('Repeat daily', { exact: true }).click({ force: true });
    await submitTodoModal(page);
    await expect(page.getByText('Daily review').filter({ visible: true }).last()).toBeVisible();

    // Completing today's copy spawns exactly one copy for the next due date.
    await page
      .getByRole('checkbox', { name: 'Mark complete: Daily review' })
      .first()
      .click({ force: true });
    await expect(page.getByText('1 open', { exact: true })).toBeVisible();
    await expect(page.getByText('1 completed', { exact: true })).toBeVisible();

    // Reopening it must retract that spawn: the user is left with ONE pending
    // copy, never the reopened row plus an untouched copy beside it.
    const completedTab = page.getByRole('button', { name: 'Completed', exact: true });
    const allTab = page.getByRole('button', { name: 'All', exact: true });
    await completedTab.click();
    await expect(completedTab).toHaveAttribute('aria-pressed', 'true');
    const completedCheck = page
      .getByRole('checkbox', { name: 'Mark incomplete: Daily review' })
      .first();
    // Showing history replaces the draggable list with a virtualized SectionList.
    // Its semantic node mounts before its measured hit box; do not force a click
    // through that actionability boundary. The persisted-row oracles stay below.
    await expect(completedCheck).toBeVisible();
    await completedCheck.click();
    // "1 open" alone is true both BEFORE the reopen lands (the spawned copy is
    // the one open task) and after it (the reopened row, spawn retracted), so it
    // cannot prove the write finished. The completed count disappearing is the
    // observable that only the reopen produces; without it the row oracle below
    // races the reopen transaction on a slow machine.
    await expect(page.getByText('1 completed', { exact: true })).toBeHidden();
    await expect(page.getByText('1 open', { exact: true })).toBeVisible();
    await allTab.click();
    await expect(allTab).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('checkbox', { name: 'Mark complete: Daily review' })).toHaveCount(
      1,
    );

    // Row oracle (kept last: the harness navigates away from the app). One live
    // pending row, and the spoiling copy is a soft-deleted tombstone carrying a
    // synced remote-delete intent — never a hard delete.
    const live = await queryRows(page, `SELECT completed FROM todos WHERE deleted_at IS NULL`);
    expect(live).toEqual([{ completed: 0 }]);
    const retired = await queryRows(page, `SELECT id FROM todos WHERE deleted_at IS NOT NULL`);
    expect(retired).toHaveLength(1);
    const retiredId = String(retired[0].id);
    const intents = await queryRows(
      page,
      `SELECT operation FROM sync_outbox WHERE entity = 'todos' AND id = '${retiredId}'`,
    );
    expect(intents.map((row) => row.operation)).toContain('delete');
  });
});
