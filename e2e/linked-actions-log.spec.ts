import { test, expect } from './fixtures';
import { clearDatabase } from './helpers/db';
import { goToTab, openNewTodoModal, submitTodoModal } from './helpers/navigation';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';

/**
 * Wave 6 (task 6.3): the calorie.log / pomodoro.log effects execute canonically
 * when a linked source todo completes in V2 `QuestBoardScreen`:
 * create the source todo through the UI, attach the canonical linked-action rule
 * in SQLite, complete the task via V2's checkbox, and verify the in-app notice,
 * produced SQLite row, execution receipt, outbox intent, and rendered product
 * surface.
 */
test.describe('Linked Actions log targets', () => {
  test.beforeEach(async ({ page }) => {
    page.setDefaultNavigationTimeout(90_000);
    await goToTab(page, 'todos');
    await clearDatabase(page);
    await goToTab(page, 'todos');
  });

  test('a todo linked to a focus-session log creates one pomodoro session on completion', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const source = 'Wind down for the night';

    await openNewTodoModal(page);
    await page.getByPlaceholder('Add a task...', { exact: true }).fill(source);
    await submitTodoModal(page, { waitForClose: true });
    await expect(page.getByText(source, { exact: true }).first()).toBeVisible({ timeout: 15_000 });

    const [todo] = await queryRows(
      page,
      `SELECT id FROM todos WHERE title = '${source}' AND deleted_at IS NULL`,
    );
    const todoId = String(todo.id);
    const createdAt = '2026-01-01T00:00:00.000Z';
    await runSql(
      page,
      `INSERT INTO linked_action_rules
         (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
          target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
       VALUES
         ('link_e2e_pom_log', 'active', 'one_way', 'todos', 'todo', '${todoId}', 'todo.completed',
          'pomodoro', 'pomodoro_session', NULL, 'pomodoro.log', '{"durationSeconds":1800,"sessionType":"focus"}',
          '${createdAt}', '${createdAt}', NULL)`,
    );
    await returnToApp(page);
    await goToTab(page, 'todos');

    await page
      .locator('#sh-section-panel-todos')
      .getByRole('checkbox', { name: `Complete ${source}` })
      .first()
      .click();
    await expect(page.getByText('Logged focus session.', { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    const sessions = await queryRows(
      page,
      `SELECT duration_seconds, session_type FROM pomodoro_sessions`,
    );
    expect(sessions).toHaveLength(1);
    expect(Number(sessions[0].duration_seconds)).toBe(1800);
    expect(sessions[0].session_type).toBe('focus');
    const executions = await queryRows(
      page,
      `SELECT status, effect_type FROM linked_action_executions`,
    );
    expect(executions).toEqual([{ status: 'applied', effect_type: 'pomodoro.log' }]);
    await returnToApp(page);

    // The produced session is visible on the Focus studio's Recent Focus Log.
    await goToTab(page, 'pomodoro');
    await expect(
      page.locator('#sh-section-panel-pomodoro').getByText('30m', { exact: true }).first(),
    ).toBeVisible({ timeout: 20_000 });
  });

  test('a todo linked to a calorie entry creates a same-day entry from the inline template', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const source = 'Finish the evening study block';

    await openNewTodoModal(page);
    await page.getByPlaceholder('Add a task...', { exact: true }).fill(source);
    await submitTodoModal(page, { waitForClose: true });
    await expect(page.getByText(source, { exact: true }).first()).toBeVisible({ timeout: 15_000 });

    const [todo] = await queryRows(
      page,
      `SELECT id FROM todos WHERE title = '${source}' AND deleted_at IS NULL`,
    );
    const todoId = String(todo.id);
    const createdAt = '2026-01-01T00:00:00.000Z';
    await runSql(
      page,
      `INSERT INTO linked_action_rules
         (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
          target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
       VALUES
         ('link_e2e_cal_log', 'active', 'one_way', 'todos', 'todo', '${todoId}', 'todo.completed',
          'calories', 'calorie_log', NULL, 'calorie.log',
          '{"templateSource":"inline","savedMealId":null,"foodName":"Evening protein shake","calories":250,"protein":0,"carbs":0,"fats":0,"fiber":0,"mealType":"dinner","dateStrategy":"source_date"}',
          '${createdAt}', '${createdAt}', NULL)`,
    );
    await returnToApp(page);
    await goToTab(page, 'todos');

    await page
      .locator('#sh-section-panel-todos')
      .getByRole('checkbox', { name: `Complete ${source}` })
      .first()
      .click();
    await expect(page.getByText(/Linked Actions logged/)).toBeVisible({
      timeout: 15_000,
    });

    const entries = await queryRows(
      page,
      `SELECT food_name, calories, meal_type, consumed_on FROM calorie_entries WHERE deleted_at IS NULL`,
    );
    expect(entries).toHaveLength(1);
    expect(entries[0].food_name).toBe('Evening protein shake');
    expect(Number(entries[0].calories)).toBe(250);
    expect(entries[0].meal_type).toBe('dinner');
    expect(String(entries[0].consumed_on)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const executions = await queryRows(
      page,
      `SELECT status, effect_type FROM linked_action_executions`,
    );
    expect(executions).toEqual([{ status: 'applied', effect_type: 'calorie.log' }]);
    const intents = await queryRows(
      page,
      `SELECT operation FROM sync_outbox WHERE entity = 'calorie_entries'`,
    );
    expect(intents).toEqual([{ operation: 'create' }]);
    await returnToApp(page);

    // Produced calorie entry renders on the Nutrition studio.
    await goToTab(page, 'calories');
    await expect(
      page
        .locator('#sh-section-panel-calories')
        .getByText('Evening protein shake', { exact: true })
        .first(),
    ).toBeVisible({ timeout: 20_000 });
  });
});
