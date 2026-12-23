import { test, expect, type Page } from './fixtures';
import { goToTab, openNewTodoModal, submitTodoModal } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';

async function deleteTodoViaUi(page: Page, title: string) {
  const panel = page.locator('#sh-section-panel-todos');
  await panel
    .getByRole('button', { name: `Actions for ${title}`, exact: true })
    .first()
    .click();
  await panel
    .getByRole('button', { name: `Delete ${title}`, exact: true })
    .first()
    .click();
  const deleteDialog = page.getByRole('dialog', { name: 'Remove Task' });
  await expect(deleteDialog).toBeVisible({ timeout: 10_000 });
  await expect(deleteDialog.getByText(new RegExp(title))).toBeVisible();
  await deleteDialog.getByRole('button', { name: 'Delete Task', exact: true }).click();
  await expect(deleteDialog).toBeHidden({ timeout: 10_000 });
}

async function seedUndatedDailyTodo(page: Page, id: string, recId: string, title: string) {
  const ts = '2026-08-10T08:00:00.000Z';
  await runSql(
    page,
    `BEGIN;
     INSERT INTO todo_recurrence_series
       (id, title, notes, priority, created_at, updated_at, deleted_at)
     VALUES
       ('${recId}', '${title}', NULL, 'normal', '${ts}', '${ts}', NULL);
     INSERT INTO todos
       (id, title, notes, completed, completed_at, priority, due_date, recurrence, recurrence_id,
        recurrence_date_key, recurrence_touched, sort_order, created_at, updated_at, deleted_at)
     VALUES
       ('${id}', '${title}', NULL, 0, NULL, 'normal', NULL, 'daily', '${recId}',
        NULL, 0, 0, '${ts}', '${ts}', NULL);
     COMMIT;`,
  );
  await returnToApp(page);
  await goToTab(page, 'todos');
}

test.describe('Todos', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'todos');
    await clearDatabase(page);
    await goToTab(page, 'todos');
  });

  test('shows empty state when no todos exist', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-todos');
    await expect(panel.getByText('Crisp & clear!', { exact: true })).toBeVisible();
  });

  test('does not add todo with empty title', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-todos');
    await openNewTodoModal(page);
    await submitTodoModal(page);
    await expect(panel.getByText('Crisp & clear!', { exact: true })).toBeVisible();
    const rows = await queryRows(page, 'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL');
    expect(Number(rows[0]?.n)).toBe(0);
  });

  test('adds a new todo', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-todos');
    await openNewTodoModal(page);
    await panel.getByPlaceholder('Add a task...', { exact: true }).fill('Buy groceries');
    await submitTodoModal(page, { waitForClose: true });
    await expect(panel.getByText('Buy groceries', { exact: true })).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT title, completed FROM todos WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([{ title: 'Buy groceries', completed: 0 }]);
  });

  test('completes a todo', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-todos');
    await openNewTodoModal(page);
    await panel.getByPlaceholder('Add a task...', { exact: true }).fill('Read a book');
    await submitTodoModal(page, { waitForClose: true });

    const completionControl = panel.getByRole('checkbox', {
      name: 'Complete Read a book',
      exact: true,
    });
    await expect(completionControl).toBeVisible();
    await expect(completionControl).not.toBeChecked();
    await completionControl.click();

    const completedChip = panel.getByRole('button', { name: 'Completed (1)', exact: true });
    await expect(completedChip).toBeVisible({ timeout: 10_000 });
    await completedChip.click();
    const completedCheckbox = panel
      .getByRole('checkbox', { name: 'Reopen Read a book', exact: true })
      .first();
    await expect(completedCheckbox).toBeVisible();
    await expect
      .soft(completedCheckbox, 'V2 a11y: completed role="checkbox" must expose aria-checked="true"')
      .toHaveAttribute('aria-checked', 'true');
    await expect(panel.getByText('Read a book', { exact: true }).first()).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT title, completed FROM todos WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([{ title: 'Read a book', completed: 1 }]);
  });

  test('deletes a todo', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-todos');
    await openNewTodoModal(page);
    await panel.getByPlaceholder('Add a task...', { exact: true }).fill('Delete me');
    await submitTodoModal(page, { waitForClose: true });
    await expect(panel.getByText('Delete me', { exact: true })).toBeVisible();

    await deleteTodoViaUi(page, 'Delete me');
    await expect(panel.getByText('Delete me', { exact: true })).toHaveCount(0);
    await expect(panel.getByText('Crisp & clear!', { exact: true })).toBeVisible();

    const rows = await queryRows(page, `SELECT deleted_at FROM todos`);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.deleted_at).not.toBeNull();
  });

  test('completing or deleting by keyboard moves focus to the next task, then the heading', async ({
    page,
  }) => {
    const ts = '2026-08-10T08:00:00.000Z';
    const rows = ['First', 'Second', 'Third'].map(
      (title, i) => `('todo_focus_${i}', '${title}', 0, 'normal', ${i}, '${ts}', '${ts}')`,
    );
    await runSql(
      page,
      `INSERT INTO todos (id, title, completed, priority, sort_order, created_at, updated_at)
       VALUES ${rows.join(', ')};`,
    );
    await returnToApp(page);
    await goToTab(page, 'todos');
    const panel = page.locator('#sh-section-panel-todos');
    const boxes = panel.getByRole('checkbox', { name: /^Complete / });
    await expect(boxes).toHaveCount(3);
    const names = await boxes.evaluateAll((all) => all.map((el) => el.getAttribute('aria-label')!));
    const box = (i: number) => panel.getByRole('checkbox', { name: names[i], exact: true });

    await box(0).focus();
    await page.keyboard.press('Space');
    await expect(boxes).toHaveCount(2);
    await expect(box(1)).toBeFocused();

    await deleteTodoViaUi(page, names[1].replace('Complete ', ''));
    await expect(boxes).toHaveCount(1);
    await expect(box(2)).toBeFocused();

    await page.keyboard.press('Space');
    await expect(boxes).toHaveCount(0);
    await expect(panel.getByRole('heading', { name: 'Tasks', exact: true })).toBeFocused();
  });

  test('todo persists after hard reload', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-todos');
    await openNewTodoModal(page);
    await panel.getByPlaceholder('Add a task...', { exact: true }).fill('Persistent todo');
    await submitTodoModal(page, { waitForClose: true });
    await expect(panel.getByText('Persistent todo', { exact: true }).first()).toBeVisible();

    await page.reload();
    await page.waitForLoadState('load');
    await goToTab(page, 'todos');

    await expect(panel.getByText('Persistent todo', { exact: true }).first()).toBeVisible();
  });

  test('completing a linked source todo completes the target todo', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-todos');
    await openNewTodoModal(page);
    await panel.getByPlaceholder('Add a task...', { exact: true }).fill('Linked target task');
    await submitTodoModal(page, { waitForClose: true });
    await expect(panel.getByText('Linked target task', { exact: true }).first()).toBeVisible();

    await openNewTodoModal(page);
    await panel.getByPlaceholder('Add a task...', { exact: true }).fill('Linked source task');
    await submitTodoModal(page, { waitForClose: true });
    await expect(panel.getByText('Linked source task', { exact: true }).first()).toBeVisible();

    const [target] = await queryRows(
      page,
      `SELECT id FROM todos WHERE title = 'Linked target task' AND deleted_at IS NULL`,
    );
    const [source] = await queryRows(
      page,
      `SELECT id FROM todos WHERE title = 'Linked source task' AND deleted_at IS NULL`,
    );
    const ts = '2026-01-01T00:00:00.000Z';
    await runSql(
      page,
      `INSERT INTO linked_action_rules
         (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
          target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
       VALUES
         ('link_todo_to_todo', 'active', 'one_way', 'todos', 'todo', '${String(source.id)}', 'todo.completed',
          'todos', 'todo', '${String(target.id)}', 'todo.complete', '{}', '${ts}', '${ts}', NULL);`,
    );
    await returnToApp(page);
    await goToTab(page, 'todos');

    await panel.getByRole('checkbox', { name: 'Complete Linked source task', exact: true }).click();
    await expect(page.getByText(/Completed Linked target task\./i)).toBeVisible({
      timeout: 15_000,
    });
    await expect(panel.getByText('Crisp & clear!', { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    const rows = await queryRows(
      page,
      `SELECT title, completed FROM todos WHERE deleted_at IS NULL ORDER BY created_at ASC`,
    );
    expect(rows).toEqual([
      { title: 'Linked target task', completed: 1 },
      { title: 'Linked source task', completed: 1 },
    ]);
  });

  test('an undated daily series does not spawn a duplicate copy on reload', async ({ page }) => {
    await seedUndatedDailyTodo(page, 'todo_rec_undated_1', 'rec_undated_1', 'Daily undated');
    const panel = page.locator('#sh-section-panel-todos');
    await expect(panel.getByText('Daily undated', { exact: true }).first()).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Open (1)', exact: true })).toBeVisible();

    await page.reload();
    await page.waitForLoadState('load');
    await goToTab(page, 'todos');

    await expect(panel.getByText('Daily undated', { exact: true }).first()).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Open (1)', exact: true })).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT due_date, completed FROM todos WHERE deleted_at IS NULL ORDER BY created_at ASC`,
    );
    expect(rows).toEqual([{ due_date: null, completed: 0 }]);
  });

  test('completing an undated daily copy still spawns the next copy', async ({ page }) => {
    await seedUndatedDailyTodo(page, 'todo_rec_done_1', 'rec_done_1', 'Daily undated done');
    const panel = page.locator('#sh-section-panel-todos');
    await expect(panel.getByText('Daily undated done', { exact: true }).first()).toBeVisible();

    await panel
      .getByRole('checkbox', { name: 'Complete Daily undated done', exact: true })
      .first()
      .click();

    await expect(panel.getByRole('button', { name: 'Completed (1)', exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect(panel.getByRole('button', { name: 'Open (1)', exact: true })).toBeVisible();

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
    await seedUndatedDailyTodo(page, 'todo_rec_reopen_1', 'rec_reopen_1', 'Daily review');
    const panel = page.locator('#sh-section-panel-todos');
    await expect(panel.getByText('Daily review', { exact: true }).first()).toBeVisible();

    // Completing today's copy spawns tomorrow's copy.
    await panel
      .getByRole('checkbox', { name: 'Complete Daily review', exact: true })
      .first()
      .click();
    await expect(panel.getByRole('button', { name: 'Completed (1)', exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect(panel.getByRole('button', { name: 'Open (1)', exact: true })).toBeVisible();

    // Reopening from Completed must retract the spawned copy.
    await panel.getByRole('button', { name: 'Completed (1)', exact: true }).click();
    const completedCheck = panel
      .getByRole('checkbox', { name: 'Reopen Daily review', exact: true })
      .first();
    await expect(completedCheck).toBeVisible();
    await completedCheck.click();

    await expect(panel.getByRole('button', { name: 'Completed (0)', exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect(panel.getByRole('button', { name: 'Open (1)', exact: true })).toBeVisible();
    await panel.getByRole('button', { name: 'Open (1)', exact: true }).click();
    await expect(
      panel.getByRole('checkbox', { name: 'Complete Daily review', exact: true }),
    ).toHaveCount(1);

    // Row oracle: one live pending row; retired spawn is soft-deleted with a sync delete intent.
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
