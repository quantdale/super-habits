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
  await expect(page.getByText(/Today's consistency/i)).toBeVisible({ timeout: 15_000 });
  await page.getByLabel('Add habit').click({ force: true });
  await page.getByLabel('Habit name').fill(name);
  await page.getByText('Create habit', { exact: true }).locator('..').click({ force: true });
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible({ timeout: 15_000 });
}

async function createLinkedTodoToHabit(
  page: Page,
  todoTitle: string,
  habitName: string,
): Promise<void> {
  await switchSection(page, 'todos');
  await openNewTodoModal(page);
  const dialog = page.getByRole('dialog');
  await dialog.getByPlaceholder('Add a task...', { exact: true }).fill(todoTitle);
  await dialog.getByRole('button', { name: 'Add linked action', exact: true }).click({
    force: true,
  });
  await expect(dialog.getByText('Task completed', { exact: true })).toBeVisible();
  await dialog.getByText('Task completed', { exact: true }).click({ force: true });
  await dialog.getByText('Habits', { exact: true }).click({ force: true });
  await dialog.getByText('Choose target item', { exact: true }).locator('..').click({
    force: true,
  });

  const targetPicker = page.getByRole('dialog').filter({ hasText: 'Linked Actions target picker' });
  await targetPicker.getByText(habitName, { exact: true }).click({ force: true });
  await targetPicker.getByText('Use existing habit', { exact: true }).locator('..').click({
    force: true,
  });

  await dialog.getByText('Increment target habit', { exact: true }).click({ force: true });
  await submitTodoModal(page, { waitForClose: true });
  await expect(page.getByText(todoTitle, { exact: true }).first()).toBeVisible({ timeout: 15_000 });
}

async function toggleTodoCheckbox(page: Page, title: string): Promise<void> {
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const checkbox = page
    .locator(ACTIVE_SECTION_SELECTOR)
    .getByRole('checkbox', { name: new RegExp(`^Mark (?:in)?complete: ${escaped}$`) });
  const before = await checkbox.getAttribute('aria-checked');
  await checkbox.click({ force: true });
  const expected = before === 'true' ? 'false' : 'true';
  await expect
    .poll(
      async () => {
        const current = await page
          .locator(ACTIVE_SECTION_SELECTOR)
          .locator('[role="checkbox"]')
          .evaluateAll(
            (elements, target) =>
              elements
                .find((el) => (el.getAttribute('aria-label') ?? '').endsWith(`: ${target}`))
                ?.getAttribute('aria-checked') ?? null,
            title,
          );
        return current === expected || current === null;
      },
      { timeout: 15_000 },
    )
    .toBe(true);
}

async function showCompletedTodos(page: Page): Promise<void> {
  const show = page.getByText(/^Show completed/);
  await expect(show)
    .toBeVisible({ timeout: 15_000 })
    .catch(() => {
      // Already shown.
    });
  if ((await show.count()) > 0) {
    await show.click({ force: true });
    await expect(page.getByRole('button', { name: 'Completed', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  }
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
    await page.getByRole('button', { name: 'All', exact: true }).click();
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
    await page.getByLabel(`Delete ${foodName}`).click();
    const deleteDialog = page.getByRole('dialog', { name: 'Delete entry' });
    await expect(deleteDialog).toBeVisible({ timeout: 10_000 });
    await deleteDialog.getByRole('button', { name: 'Delete entry' }).click();
    await expect(deleteDialog).toBeHidden({ timeout: 10_000 });
    await expect(page.getByLabel(`Delete ${foodName}`)).toHaveCount(0, { timeout: 15_000 });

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
      // Wait for initial static asset fetches to settle before toggling offline
      // (the chromium project blocks service workers for the DB harness).
      await page.waitForLoadState('networkidle').catch(() => {});

      // Go offline and verify offline banner appears.
      deliberatelyOffline = true;
      await context.setOffline(true);
      await nudgeConnectivityListeners(page);
      await expect(page.getByText(OFFLINE_PILL_TEXT)).toBeVisible({ timeout: 10_000 });

      // Write a standalone todo while offline.
      await openNewTodoModal(page);
      await page
        .getByRole('dialog')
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
        expect.arrayContaining(['habit_completions', 'habits', 'linked_action_rules', 'todos']),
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
