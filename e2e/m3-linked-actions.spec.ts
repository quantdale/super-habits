import { type Page, test, expect } from './fixtures';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { clickCaloriesAddEntry, fillCaloriesMacros } from './helpers/forms';
import { goToTab, openNewTodoModal, submitTodoModal } from './helpers/navigation';
import { ACTIVE_SECTION_SELECTOR, switchSection } from './helpers/oracles';

/**
 * M3 — Canonical Linked Actions, Undo/Delete Reconciliation & Offline-First PWA E2E.
 *
 * Verifies end-to-end in Chromium with real SQLite row oracles:
 *  1. Cross-module Todo -> Habit linked action fires canonically once; reopening
 *     the todo cleanly reverses the habit credit (floor 0, row deleted, execution
 *     marked 'reversed') and re-completing applies once again without double credit.
 *  2. Cross-module Nutrition (calorie.entry_logged) -> Habit linked action fires
 *     canonically once on meal log; deleting the logged meal cleanly reverses the
 *     habit credit and marks the execution 'reversed'.
 *  3. Offline-first operation: toggling browser offline, performing local writes
 *     and triggering a Linked Action, restoring online, and reloading preserves
 *     full SQLite + UI integrity with zero console or page errors.
 */

const OFFLINE_PILL_TEXT = 'Offline — changes stay on this device';

async function createHabit(page: Page, name: string): Promise<void> {
  await switchSection(page, 'habits');
  const panel = page.locator('#sh-section-panel-habits');
  await panel.getByRole('button', { name: 'Add habit', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'New Habit' });
  await dialog.getByLabel('Habit name').fill(name);
  await dialog.getByLabel('Daily target value').fill('1');
  await dialog.getByRole('button', { name: 'Create Habit', exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 10_000 });
  await expect(panel.getByText(name, { exact: true }).first()).toBeVisible({ timeout: 15_000 });
}

async function createLinkedTodoToHabit(
  page: Page,
  todoTitle: string,
  habitName: string,
): Promise<void> {
  await switchSection(page, 'todos');
  await openNewTodoModal(page);
  await page.getByPlaceholder('Add a task...', { exact: true }).fill(todoTitle);
  await submitTodoModal(page, { waitForClose: true });
  await expect(page.getByText(todoTitle, { exact: true }).first()).toBeVisible({ timeout: 15_000 });

  const [todo] = await queryRows(
    page,
    `SELECT id FROM todos WHERE title = '${todoTitle}' AND deleted_at IS NULL`,
  );
  const [habit] = await queryRows(
    page,
    `SELECT id FROM habits WHERE name = '${habitName}' AND deleted_at IS NULL`,
  );
  const createdAt = '2026-01-01T00:00:00.000Z';
  await runSql(
    page,
    `INSERT INTO linked_action_rules
       (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
        target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
     VALUES
       ('link_m3_todo_habit', 'active', 'one_way', 'todos', 'todo', '${String(todo.id)}', 'todo.completed',
        'habits', 'habit', '${String(habit.id)}', 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}',
        '${createdAt}', '${createdAt}', NULL)`,
  );
  await returnToApp(page);
  await switchSection(page, 'todos');
  await expect(page.getByText(todoTitle, { exact: true }).first()).toBeVisible({ timeout: 15_000 });
}

async function toggleTodoCheckbox(page: Page, title: string): Promise<void> {
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const checkbox = page
    .locator(ACTIVE_SECTION_SELECTOR)
    .getByRole('checkbox', { name: new RegExp(`^(?:Complete|Reopen) ${escaped}$`) })
    .first();
  await expect(checkbox).toBeVisible({ timeout: 15_000 });
  const beforeLabel = (await checkbox.getAttribute('aria-label')) ?? '';
  await checkbox.click();
  // Wait for the clicked checkbox's label to flip or leave the active filter
  // view so SQLite writes, linked-action dispatch/reversal, and React state
  // refresh have all settled before any DB-harness navigation.
  await expect(
    page.locator(ACTIVE_SECTION_SELECTOR).getByRole('checkbox', { name: beforeLabel, exact: true }),
  ).toHaveCount(0, { timeout: 15_000 });
}

async function showCompletedTodos(page: Page): Promise<void> {
  const panel = page.locator('#sh-section-panel-todos');
  const completedChip = panel.getByRole('button', { name: /^Completed/ }).first();
  await expect(completedChip).toBeVisible({ timeout: 15_000 });
  await completedChip.click();
  await expect(panel.getByRole('checkbox', { name: /^Reopen / }).first()).toBeVisible({
    timeout: 15_000,
  });
}

async function nudgeConnectivityListeners(page: Page): Promise<void> {
  await page.evaluate(() => {
    const connection = (navigator as { connection?: EventTarget }).connection;
    connection?.dispatchEvent(new Event('change'));
  });
}

test.describe('M3 — Canonical Linked Actions, reconciliation & offline-first PWA', () => {
  test.beforeEach(async ({ page }) => {
    page.setDefaultNavigationTimeout(90_000);
    await goToTab(page, 'todos');
    await clearDatabase(page);
    await goToTab(page, 'todos');
  });

  test('todo.completed -> habit.increment fires canonically once and reopening reverses credit cleanly', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const habitName = 'Morning Hydration';
    const todoTitle = 'Fill water bottle';

    await createHabit(page, habitName);
    await createLinkedTodoToHabit(page, todoTitle, habitName);

    // 1. Complete source todo -> canonical habit.increment fires once.
    await toggleTodoCheckbox(page, todoTitle);
    await expect(page.getByText(`Added progress to ${habitName}.`, { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    const completionsAfterComplete = await queryRows(
      page,
      `SELECT count FROM habit_completions
       WHERE habit_id = (SELECT id FROM habits WHERE name = '${habitName}')`,
    );
    expect(completionsAfterComplete).toEqual([{ count: 1 }]);

    const executionsAfterComplete = await queryRows(
      page,
      `SELECT status, effect_type FROM linked_action_executions ORDER BY created_at ASC`,
    );
    expect(executionsAfterComplete).toEqual([
      { status: 'applied', effect_type: 'habit.increment' },
    ]);

    const eventsAfterComplete = await queryRows(
      page,
      `SELECT trigger_type, source_label FROM linked_action_events ORDER BY created_at ASC`,
    );
    expect(eventsAfterComplete).toEqual([
      { trigger_type: 'todo.completed', source_label: todoTitle },
    ]);

    // 2. Reopen completed todo -> reverses habit credit cleanly (no negative count, no orphan applied execution).
    await returnToApp(page);
    await switchSection(page, 'todos');
    await showCompletedTodos(page);
    await toggleTodoCheckbox(page, todoTitle);

    const completionsAfterReopen = await queryRows(
      page,
      `SELECT count FROM habit_completions
       WHERE habit_id = (SELECT id FROM habits WHERE name = '${habitName}')`,
    );
    expect(completionsAfterReopen).toEqual([]);

    const executionsAfterReopen = await queryRows(
      page,
      `SELECT status, effect_type FROM linked_action_executions ORDER BY created_at ASC`,
    );
    expect(executionsAfterReopen).toEqual([{ status: 'reversed', effect_type: 'habit.increment' }]);

    // 3. Genuine re-completion applies once again so net count is 1 (never 2).
    await returnToApp(page);
    await switchSection(page, 'todos');
    await toggleTodoCheckbox(page, todoTitle);
    await expect(page.getByText(`Added progress to ${habitName}.`, { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    const completionsAfterRecomplete = await queryRows(
      page,
      `SELECT count FROM habit_completions
       WHERE habit_id = (SELECT id FROM habits WHERE name = '${habitName}')`,
    );
    expect(completionsAfterRecomplete).toEqual([{ count: 1 }]);

    const executionsAfterRecomplete = await queryRows(
      page,
      `SELECT status, effect_type FROM linked_action_executions ORDER BY created_at ASC`,
    );
    expect(executionsAfterRecomplete).toEqual([
      { status: 'reversed', effect_type: 'habit.increment' },
      { status: 'applied', effect_type: 'habit.increment' },
    ]);
    await returnToApp(page);
  });

  test('calorie.entry_logged -> habit.increment fires canonically on meal log and deleting the meal reverses credit cleanly', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const habitName = 'Log Healthy Meals';
    const foodName = 'Greek Yogurt Bowl';

    await createHabit(page, habitName);

    // Seed the canonical calorie.entry_logged -> habit.increment rule for the target habit.
    const habitRows = await queryRows(
      page,
      `SELECT id FROM habits WHERE name = '${habitName}' AND deleted_at IS NULL`,
    );
    expect(habitRows).toHaveLength(1);
    const habitId = String(habitRows[0].id);
    const createdAt = '2026-01-01T00:00:00.000Z';
    await runSql(
      page,
      `INSERT INTO linked_action_rules
         (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
          target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
       VALUES
         ('lrule_m3_cal_habit', 'active', 'one_way', 'calories', 'calorie_log', NULL, 'calorie.entry_logged',
          'habits', 'habit', '${habitId}', 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}',
          '${createdAt}', '${createdAt}', NULL)`,
    );

    // 1. Log a meal through the real Nutrition UI -> canonical linked action increments habit once.
    await returnToApp(page);
    await switchSection(page, 'calories');
    await fillCaloriesMacros(page, foodName, '20', '30', '5', '4');
    await clickCaloriesAddEntry(page);
    await expect(page.getByText(`Added progress to ${habitName}.`, { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(foodName, { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });

    const entriesAfterLog = await queryRows(
      page,
      `SELECT food_name, deleted_at FROM calorie_entries WHERE food_name = '${foodName}'`,
    );
    expect(entriesAfterLog).toEqual([{ food_name: foodName, deleted_at: null }]);

    const completionsAfterLog = await queryRows(
      page,
      `SELECT count FROM habit_completions WHERE habit_id = '${habitId}'`,
    );
    expect(completionsAfterLog).toEqual([{ count: 1 }]);

    const executionsAfterLog = await queryRows(
      page,
      `SELECT status, effect_type FROM linked_action_executions ORDER BY created_at ASC`,
    );
    expect(executionsAfterLog).toEqual([{ status: 'applied', effect_type: 'habit.increment' }]);

    const eventsAfterLog = await queryRows(
      page,
      `SELECT trigger_type, source_label FROM linked_action_events ORDER BY created_at ASC`,
    );
    expect(eventsAfterLog).toEqual([
      { trigger_type: 'calorie.entry_logged', source_label: foodName },
    ]);

    // 2. Delete the logged meal through the real Nutrition UI -> cleanly reverses habit credit.
    await returnToApp(page);
    await switchSection(page, 'calories');
    await page.getByRole('button', { name: `Remove ${foodName}`, exact: true }).click();
    const deleteDialog = page.getByRole('dialog', { name: 'Remove Meal' });
    await expect(deleteDialog).toBeVisible({ timeout: 10_000 });
    await deleteDialog.getByRole('button', { name: 'Remove Meal', exact: true }).click();
    await expect(deleteDialog).toBeHidden({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: `Remove ${foodName}`, exact: true })).toHaveCount(
      0,
      { timeout: 15_000 },
    );

    const activeEntriesAfterDelete = await queryRows(
      page,
      `SELECT id FROM calorie_entries WHERE food_name = '${foodName}' AND deleted_at IS NULL`,
    );
    expect(activeEntriesAfterDelete).toEqual([]);

    const completionsAfterDelete = await queryRows(
      page,
      `SELECT count FROM habit_completions WHERE habit_id = '${habitId}'`,
    );
    expect(completionsAfterDelete).toEqual([]);

    const executionsAfterDelete = await queryRows(
      page,
      `SELECT status, effect_type FROM linked_action_executions ORDER BY created_at ASC`,
    );
    expect(executionsAfterDelete).toEqual([{ status: 'reversed', effect_type: 'habit.increment' }]);
    await returnToApp(page);
  });

  test('offline-first operation: offline writes + linked action trigger survive online restore and reload with zero errors', async ({
    page,
    context,
  }) => {
    test.setTimeout(120_000);
    const habitName = 'Evening Reading';
    const linkedTodo = 'Read 10 pages';
    const standaloneTodo = 'Offline journal check';

    await createHabit(page, habitName);
    await createLinkedTodoToHabit(page, linkedTodo, habitName);

    let deliberatelyOffline = false;
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const onConsole = (msg: import('@playwright/test').ConsoleMessage) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (
        deliberatelyOffline &&
        text === 'Failed to load resource: net::ERR_INTERNET_DISCONNECTED'
      ) {
        return;
      }
      consoleErrors.push(text);
    };
    const onPageError = (err: Error) => {
      pageErrors.push(err.message);
    };
    page.on('console', onConsole);
    page.on('pageerror', onPageError);

    try {
      // Warm MaterialIcons + Nunito font faces while online (Settings uses
      // MaterialIcons/Nunito, whereas V2 studios only use Ionicons; chromium
      // blocks service workers for the DB harness, so ConnectivityIndicator's
      // first offline <MaterialIcons> mount would otherwise fail font loading).
      await page.getByRole('button', { name: 'Open settings', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Close settings', exact: true })).toBeVisible({
        timeout: 10_000,
      });
      await page.waitForLoadState('networkidle').catch(() => {});
      await page.evaluate(async () => {
        if (!document.fonts) return;
        const loads: Promise<FontFace>[] = [];
        document.fonts.forEach((font) => {
          loads.push(font.load());
        });
        await Promise.allSettled(loads);
        await document.fonts.ready;
      });
      await page.getByRole('button', { name: 'Close settings', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Close settings', exact: true })).toBeHidden({
        timeout: 10_000,
      });

      // Go offline and verify offline banner appears.
      deliberatelyOffline = true;
      await context.setOffline(true);
      await nudgeConnectivityListeners(page);
      await expect(page.getByText(OFFLINE_PILL_TEXT)).toBeVisible({ timeout: 10_000 });

      // Write a standalone todo while offline.
      await openNewTodoModal(page);
      await page
        .locator('#sh-section-panel-todos')
        .getByPlaceholder('Add a task...', { exact: true })
        .fill(standaloneTodo);
      await submitTodoModal(page, { waitForClose: true });
      await expect(page.getByText(standaloneTodo, { exact: true }).first()).toBeVisible({
        timeout: 15_000,
      });

      // Trigger the Linked Action while offline.
      await toggleTodoCheckbox(page, linkedTodo);
      await expect(page.getByText(`Added progress to ${habitName}.`, { exact: true })).toBeVisible({
        timeout: 15_000,
      });

      // Restore online and verify offline indicator clears.
      await context.setOffline(false);
      deliberatelyOffline = false;
      await nudgeConnectivityListeners(page);
      await expect(page.getByText(OFFLINE_PILL_TEXT)).toBeHidden({ timeout: 10_000 });

      // Reload app and verify UI + SQLite integrity.
      await returnToApp(page);
      await switchSection(page, 'todos');
      await expect(page.getByText(standaloneTodo, { exact: true }).first()).toBeVisible({
        timeout: 15_000,
      });
      await switchSection(page, 'habits');
      await expect(page.getByText(habitName, { exact: true }).first()).toBeVisible({
        timeout: 15_000,
      });

      const todosRows = await queryRows(
        page,
        `SELECT title, completed FROM todos WHERE deleted_at IS NULL ORDER BY title ASC`,
      );
      expect(todosRows).toEqual([
        { title: standaloneTodo, completed: 0 },
        { title: linkedTodo, completed: 1 },
      ]);

      const habitCompletions = await queryRows(
        page,
        `SELECT count FROM habit_completions
         WHERE habit_id = (SELECT id FROM habits WHERE name = '${habitName}')`,
      );
      expect(habitCompletions).toEqual([{ count: 1 }]);

      const executions = await queryRows(
        page,
        `SELECT status, effect_type FROM linked_action_executions ORDER BY created_at ASC`,
      );
      expect(executions).toEqual([{ status: 'applied', effect_type: 'habit.increment' }]);

      const outboxEntities = await queryRows(
        page,
        `SELECT DISTINCT entity FROM sync_outbox ORDER BY entity ASC`,
      );
      expect(outboxEntities.map((r) => r.entity)).toEqual(
        expect.arrayContaining(['habit_completions', 'habits', 'todos']),
      );

      expect(consoleErrors, 'expected zero console.error messages').toEqual([]);
      expect(pageErrors, 'expected zero uncaught pageerror exceptions').toEqual([]);
      await returnToApp(page);
    } finally {
      deliberatelyOffline = false;
      await context.setOffline(false).catch(() => {});
      page.off('console', onConsole);
      page.off('pageerror', onPageError);
    }
  });
});
