import { expect, type Page } from '@playwright/test';
import { defineJourney } from '../helpers/journey';
import { ACTIVE_SECTION_SELECTOR, expectRows, switchSection } from '../helpers/oracles';
import { resetAll } from '../helpers/reset';
import { queryRows, returnToApp, runSql } from '../helpers/dbHarness';
import { openNewTodoModal, submitTodoModal } from '../helpers/navigation';

/**
 * Linked Actions P0 regression: a todo.completed → habit.increment rule may
 * fire once per source/day, even when untick → tick creates fresh event and
 * chain ids. Source todo and target habit are created and toggled through the
 * real V2 UI (`QuestBoardScreen` / `HabitGardenScreen`), the active rule is
 * persisted in `linked_action_rules`, and all correctness assertions use SQLite
 * row oracles.
 */

const SOURCE = 'Finish the daily report';
const TARGET = 'Drink water';

function executionsSql(): string {
  return `
    SELECT e.status, e.effect_type
    FROM linked_action_executions e
    JOIN linked_action_rules r ON r.id = e.rule_id
    WHERE r.source_entity_id = (SELECT id FROM todos WHERE title = '${SOURCE}')
    ORDER BY e.created_at ASC`;
}

async function toggleTodo(page: Page, title: string): Promise<void> {
  const escapedTitle = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const checkbox = page
    .locator(ACTIVE_SECTION_SELECTOR)
    .getByRole('checkbox', { name: new RegExp(`^(?:Complete|Reopen) ${escapedTitle}$`) });
  await expect(checkbox).toBeVisible({ timeout: 15_000 });
  const oldLabel = (await checkbox.getAttribute('aria-label')) ?? '';
  await checkbox.click({ force: true });
  await expect(
    page.locator(ACTIVE_SECTION_SELECTOR).getByRole('checkbox', { name: oldLabel, exact: true }),
  ).toHaveCount(0, { timeout: 15_000 });
}

async function selectCompletedTab(page: Page): Promise<void> {
  const panel = page.locator('#sh-section-panel-todos');
  const chip = panel.getByRole('button', { name: /^Completed \(\d+\)$/ }).first();
  await expect(chip).toBeVisible({ timeout: 15_000 });
  const count = Number(/\((\d+)\)/.exec((await chip.getAttribute('aria-label')) ?? '')?.[1] ?? 0);
  await chip.click();
  // FilterChip's selected state is not exposed to the web a11y tree
  // (RN-web ignores accessibilityState), so assert the observable list state:
  // the Completed view lists only reopenable rows.
  await expect(panel.getByRole('checkbox', { name: /^Complete / })).toHaveCount(0);
  if (count > 0) {
    await expect(panel.getByRole('checkbox', { name: /^Reopen / }).first()).toBeVisible();
  }
}

async function selectOpenTab(page: Page): Promise<void> {
  const panel = page.locator('#sh-section-panel-todos');
  const chip = panel.getByRole('button', { name: /^Today \(\d+\)$/ }).first();
  await expect(chip).toBeVisible({ timeout: 15_000 });
  const count = Number(/\((\d+)\)/.exec((await chip.getAttribute('aria-label')) ?? '')?.[1] ?? 0);
  await chip.click();
  // Observable list state (see selectCompletedTab): only open rows render.
  await expect(panel.getByRole('checkbox', { name: /^Reopen / })).toHaveCount(0);
  if (count > 0) {
    await expect(panel.getByRole('checkbox', { name: /^Complete / }).first()).toBeVisible();
  }
}

async function createTargetHabit(page: Page): Promise<void> {
  await switchSection(page, 'habits');
  const panel = page.locator('#sh-section-panel-habits');
  await panel.getByRole('button', { name: 'Add habit', exact: true }).first().click();
  await page.getByLabel('Habit name').fill(TARGET);
  await page.getByLabel('Daily target value').fill('1');
  await page.getByRole('button', { name: 'Create Habit', exact: true }).click();
  await expect(panel.getByText(TARGET, { exact: true }).first()).toBeVisible({ timeout: 15_000 });
}

async function createSourceTodoAndRule(page: Page): Promise<void> {
  const panel = page.locator('#sh-section-panel-todos');
  await openNewTodoModal(page);
  await panel.getByPlaceholder('Add a task...', { exact: true }).fill(SOURCE);
  await submitTodoModal(page, { waitForClose: true });
  await expect(panel.getByText(SOURCE, { exact: true }).first()).toBeVisible();

  const rows = await queryRows(
    page,
    `SELECT
       (SELECT id FROM todos WHERE title = '${SOURCE}' AND deleted_at IS NULL) AS sourceId,
       (SELECT id FROM habits WHERE name = '${TARGET}' AND deleted_at IS NULL) AS targetId`,
  );
  const sourceId = String(rows[0]?.sourceId ?? '');
  const targetId = String(rows[0]?.targetId ?? '');
  expect(sourceId).not.toBe('');
  expect(targetId).not.toBe('');
  const now = new Date().toISOString();
  await runSql(
    page,
    `INSERT INTO linked_action_rules (
       id, status, direction_policy, bidirectional_group_id,
       source_feature, source_entity_type, source_entity_id, trigger_type,
       target_feature, target_entity_type, target_entity_id, effect_type,
       effect_payload, created_at, updated_at, deleted_at
     ) VALUES (
       'link_1786000000000_chain002', 'active', 'one_way', NULL,
       'todos', 'todo', '${sourceId}', 'todo.completed',
       'habits', 'habit', '${targetId}', 'habit.increment',
       '{"amount":1,"dateStrategy":"source_date"}', '${now}', '${now}', NULL
     );`,
  );
  await returnToApp(page);
  await switchSection(page, 'todos');
}

defineJourney({
  persona: 'P3 — Priya, the Power User',
  goal: 'habit increment linked action fires once per source completion day',
  risks: ['R4'],
  steps: [
    {
      name: 'setup: reset, create target habit, and wire the increment rule',
      run: async ({ page }) => {
        await resetAll(page);
        await returnToApp(page);
        await createTargetHabit(page);
        await switchSection(page, 'todos');
        await createSourceTodoAndRule(page);
        await expect(
          page.locator('#sh-section-panel-todos').getByText(SOURCE, { exact: true }).first(),
        ).toBeVisible();
      },
    },
    {
      name: 'complete source: target habit increments exactly once',
      run: async ({ page }) => {
        await toggleTodo(page, SOURCE);
        await expect(page.getByText(`Added progress to ${TARGET}.`, { exact: true })).toBeVisible({
          timeout: 15_000,
        });
        await expectRows(page, executionsSql(), (rows) => {
          expect(rows).toEqual([{ status: 'applied', effect_type: 'habit.increment' }]);
        });
        await expectRows(
          page,
          `SELECT count FROM habit_completions WHERE habit_id = (SELECT id FROM habits WHERE name = '${TARGET}')`,
          (rows) => {
            expect(rows).toEqual([{ count: 1 }]);
          },
        );
        await returnToApp(page);
      },
    },
    {
      name: 'untick then tick: reversal reconciles cleanly and re-completion credits once',
      run: async ({ page }) => {
        await switchSection(page, 'todos');
        const panel = page.locator('#sh-section-panel-todos');
        await selectCompletedTab(page);
        await toggleTodo(page, SOURCE);
        await expect(panel.getByRole('button', { name: 'Today (1)', exact: true })).toBeVisible({
          timeout: 10_000,
        });
        await selectOpenTab(page);
        await toggleTodo(page, SOURCE);
        await expect(panel.getByRole('button', { name: 'Today (0)', exact: true })).toBeVisible({
          timeout: 10_000,
        });
        await expect(page.getByText(`Added progress to ${TARGET}.`, { exact: true })).toBeVisible({
          timeout: 15_000,
        });

        // M3 undo reconciliation: reopening the todo reverses the prior
        // habit.increment execution (status='reversed'), and re-completing
        // applies cleanly once again so the net habit completion stays 1.
        await expectRows(page, executionsSql(), (rows) => {
          expect(rows).toEqual([
            { status: 'reversed', effect_type: 'habit.increment' },
            { status: 'applied', effect_type: 'habit.increment' },
          ]);
        });
        await expectRows(
          page,
          `SELECT COUNT(*) AS count FROM linked_action_events WHERE source_entity_id = (SELECT id FROM todos WHERE title = '${SOURCE}')`,
          (rows) => {
            expect(rows).toEqual([{ count: 2 }]);
          },
        );
        await expectRows(
          page,
          `SELECT count FROM habit_completions WHERE habit_id = (SELECT id FROM habits WHERE name = '${TARGET}')`,
          (rows) => {
            expect(rows).toEqual([{ count: 1 }]);
          },
        );
      },
    },
  ],
});
