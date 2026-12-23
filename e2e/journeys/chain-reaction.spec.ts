import { expect, type Page } from '@playwright/test';
import { defineJourney } from '../helpers/journey';
import { ACTIVE_SECTION_SELECTOR, expectRows, switchSection } from '../helpers/oracles';
import { resetAll } from '../helpers/reset';
import { queryRows, returnToApp, runSql } from '../helpers/dbHarness';
import { openNewTodoModal, submitTodoModal } from '../helpers/navigation';

/**
 * J6 — "Chain reaction" (task 4.6, P3 — Priya, the Power User).
 *
 * A linked action must fire EXACTLY once per user completion, record the
 * execution, and never double-apply when the source is re-completed
 * (untick → tick). A rule whose target has been deleted must skip with
 * `target_missing` — not error and not resurrect the target.
 *
 * Scenario: source todo "Finish retro review report" is linked to target todo
 * "Drink water after the retro" with the `todo.completed` trigger and the
 * `todo.complete` effect. Source and target todos are created and toggled
 * through the real V2 `QuestBoardScreen` UI; the active `linked_action_rules`
 * row is persisted directly (V2 does not mount the legacy inline rule-authoring
 * modal, while the live linked-action engine runs on every `flipTodo` write).
 * All execution, event, rule, and target assertions use SQLite row oracles.
 */

const SOURCE = 'Finish retro review report';
const TARGET = 'Drink water after the retro';

/** The source's executions (one per fire), oldest first. */
function executionsSql(): string {
  return `
    SELECT e.status, e.effect_type, e.notice_payload, r.status AS rule_status
    FROM linked_action_executions e
    JOIN linked_action_rules r ON r.id = e.rule_id
    WHERE r.source_entity_id = (SELECT id FROM todos WHERE title = '${SOURCE}')
    ORDER BY e.created_at ASC`;
}

/** Assert the authoritative Open / Completed filter-chip counts on QuestBoardScreen. */
async function expectQueueCounts(page: Page, pending: number, completed: number): Promise<void> {
  const panel = page.locator('#sh-section-panel-todos');
  await expect(panel.getByRole('button', { name: `Open (${pending})`, exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    panel.getByRole('button', { name: `Completed (${completed})`, exact: true }),
  ).toBeVisible({ timeout: 15_000 });
}

/** Toggle the semantic todo checkbox in V2 QuestBoardScreen and wait for commit. */
async function toggleTodo(page: Page, title: string): Promise<void> {
  const escapedTitle = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const checkbox = page
    .locator(ACTIVE_SECTION_SELECTOR)
    .getByRole('checkbox', { name: new RegExp(`^(?:Complete|Reopen) ${escapedTitle}$`) });
  await expect(checkbox).toBeVisible({ timeout: 15_000 });
  const oldLabel = (await checkbox.getAttribute('aria-label')) ?? '';
  await checkbox.click({ force: true });
  // Completing moves the row from Today -> Completed; reopening moves Completed -> Today.
  await expect(
    page.locator(ACTIVE_SECTION_SELECTOR).getByRole('checkbox', { name: oldLabel, exact: true }),
  ).toHaveCount(0, { timeout: 15_000 });
}

/**
 * The counts refresh when the completion commits, before its linked actions
 * settle; the growth message follows both. Leaving the app earlier interrupts the
 * execution (recovered on the next boot), and a skipped one shows no notice.
 */
async function expectCompletionSettled(page: Page): Promise<void> {
  await expect(page.getByText(new RegExp(`· ${SOURCE}$`)).first()).toBeVisible();
}

async function selectCompletedTab(page: Page): Promise<void> {
  const panel = page.locator('#sh-section-panel-todos');
  const chip = panel.getByRole('button', { name: /^Completed \(\d+\)$/ }).first();
  await expect(chip).toBeVisible({ timeout: 15_000 });
  const count = Number(/\((\d+)\)/.exec((await chip.getAttribute('aria-label')) ?? '')?.[1] ?? 0);
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  // The Completed view lists only reopenable rows.
  await expect(panel.getByRole('checkbox', { name: /^Complete / })).toHaveCount(0);
  if (count > 0) {
    await expect(panel.getByRole('checkbox', { name: /^Reopen / }).first()).toBeVisible();
  }
}

async function selectOpenTab(page: Page): Promise<void> {
  const panel = page.locator('#sh-section-panel-todos');
  const chip = panel.getByRole('button', { name: /^Open \(\d+\)$/ }).first();
  await expect(chip).toBeVisible({ timeout: 15_000 });
  const count = Number(/\((\d+)\)/.exec((await chip.getAttribute('aria-label')) ?? '')?.[1] ?? 0);
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  // Only open rows render.
  await expect(panel.getByRole('checkbox', { name: /^Reopen / })).toHaveCount(0);
  if (count > 0) {
    await expect(panel.getByRole('checkbox', { name: /^Complete / }).first()).toBeVisible();
  }
}

/** Persist the active `todo.completed -> todo.complete` rule for SOURCE -> TARGET. */
async function seedSourceRule(page: Page): Promise<void> {
  const rows = await queryRows(
    page,
    `SELECT
       (SELECT id FROM todos WHERE title = '${SOURCE}' AND deleted_at IS NULL) AS sourceId,
       (SELECT id FROM todos WHERE title = '${TARGET}' AND deleted_at IS NULL) AS targetId`,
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
       'link_1786000000000_chain001', 'active', 'one_way', NULL,
       'todos', 'todo', '${sourceId}', 'todo.completed',
       'todos', 'todo', '${targetId}', 'todo.complete',
       '{}', '${now}', '${now}', NULL
     );`,
  );
}

defineJourney({
  persona: 'P3 — Priya, the Power User',
  goal: 'one linked action fires exactly once; the execution row exists; re-fire is suppressed; a deleted target skips with target_missing',
  risks: ['R4'],
  steps: [
    {
      name: 'setup: reset, boot, create source + target todos, wire the linked rule',
      run: async ({ page }) => {
        await resetAll(page);
        await returnToApp(page);
        await switchSection(page, 'todos');
        const panel = page.locator('#sh-section-panel-todos');

        await openNewTodoModal(page);
        await panel.getByPlaceholder('Add a task...', { exact: true }).fill(TARGET);
        await submitTodoModal(page, { waitForClose: true });
        await expect(panel.getByText(TARGET, { exact: true }).first()).toBeVisible();

        await openNewTodoModal(page);
        await panel.getByPlaceholder('Add a task...', { exact: true }).fill(SOURCE);
        await submitTodoModal(page, { waitForClose: true });
        await expect(panel.getByText(SOURCE, { exact: true }).first()).toBeVisible();

        await expectQueueCounts(page, 2, 0);
        await seedSourceRule(page);
        await returnToApp(page);
        await switchSection(page, 'todos');
        await expectQueueCounts(page, 2, 0);
      },
    },
    {
      name: 'complete the source: target completes exactly once, notice appears, execution row exists',
      run: async ({ page }) => {
        await toggleTodo(page, SOURCE);

        // The target changed through the linked action (notice) and the app
        // reflects BOTH completed todos.
        await expect(page.getByText(`Completed ${TARGET}.`, { exact: true })).toBeVisible({
          timeout: 15_000,
        });
        await expectQueueCounts(page, 0, 2);
        await page.getByRole('button', { name: 'Dismiss notice' }).click({ force: true });

        // Row-level oracle: exactly one execution, applied, with a persisted
        // notice payload and a source event of the right trigger/day.
        await expectRows(page, executionsSql(), (rows) => {
          expect(rows).toHaveLength(1);
          expect(rows[0]).toMatchObject({
            rule_status: 'active',
            status: 'applied',
            effect_type: 'todo.complete',
          });
          expect(rows[0].notice_payload).not.toBeNull();
        });
        await expectRows(
          page,
          `SELECT ev.trigger_type, ev.source_entity_id, ev.source_label
           FROM linked_action_events ev
           WHERE ev.source_entity_id = (SELECT id FROM todos WHERE title = '${SOURCE}')`,
          (rows) => {
            expect(rows).toHaveLength(1);
            expect(rows[0].trigger_type).toBe('todo.completed');
            expect(rows[0].source_label).toBe(SOURCE);
          },
        );
        await expectRows(
          page,
          `SELECT id, completed, deleted_at FROM todos WHERE title = '${TARGET}'`,
          (rows) => {
            expect(rows).toHaveLength(1);
            expect(rows[0].completed).toBe(1);
            expect(rows[0].deleted_at).toBeNull();
          },
        );
        await returnToApp(page);
      },
    },
    {
      name: 're-fire (untick then tick) does not double-apply the target effect',
      run: async ({ page }) => {
        await switchSection(page, 'todos');
        await expectQueueCounts(page, 0, 2);
        await selectCompletedTab(page);

        await toggleTodo(page, SOURCE); // untick -> pending
        await expectQueueCounts(page, 1, 1);

        await selectOpenTab(page);
        await toggleTodo(page, SOURCE); // tick again -> engine re-fires
        await expectQueueCounts(page, 0, 2);
        await expectCompletionSettled(page);

        // The re-fire ran but the effect did NOT apply again: a second,
        // 'skipped' execution (target already completed); still exactly one
        // 'applied'. The target row is unchanged.
        await expectRows(page, executionsSql(), (rows) => {
          expect(rows.map((r) => r.status)).toEqual(['applied', 'skipped']);
          expect(rows[1].notice_payload).toBeNull();
        });
        await expectRows(
          page,
          `SELECT completed, deleted_at FROM todos WHERE title = '${TARGET}'`,
          (rows) => {
            expect(rows).toHaveLength(1);
            expect(rows[0].completed).toBe(1);
            expect(rows[0].deleted_at).toBeNull();
          },
        );
        await returnToApp(page);
      },
    },
    {
      name: 'deleting the target makes the next re-fire skip with target_missing',
      run: async ({ page }) => {
        // Soft-delete the target directly (the UI delete would also remove the rule).
        await runSql(
          page,
          `UPDATE todos SET deleted_at = datetime('now') WHERE title = '${TARGET}'`,
        );
        await returnToApp(page);
        await switchSection(page, 'todos');

        await expectQueueCounts(page, 0, 1); // only the source remains, completed
        await selectCompletedTab(page);

        await toggleTodo(page, SOURCE); // untick -> pending
        await expectQueueCounts(page, 1, 0);

        await selectOpenTab(page);
        await toggleTodo(page, SOURCE); // tick again -> rule still active, target gone
        await expectQueueCounts(page, 0, 1);
        await expectCompletionSettled(page);

        // The deleted target is gone from the app's list (soft-delete filter).
        await expect(
          page.locator('#sh-section-panel-todos').getByText(TARGET, { exact: true }),
        ).toHaveCount(0);

        // Row-level oracle: a third execution, again 'skipped' (target_missing
        // — the effect's first guard before any already_completed check), and
        // no second 'applied' ever appears. The rule survives, the target is
        // soft-deleted.
        await expectRows(page, executionsSql(), (rows) => {
          expect(rows.map((r) => r.status)).toEqual(['applied', 'skipped', 'skipped']);
        });
        await expectRows(page, `SELECT deleted_at FROM todos WHERE title = '${TARGET}'`, (rows) => {
          expect(rows).toHaveLength(1); // soft-deleted row still exists
          expect(rows[0].deleted_at).not.toBeNull();
        });
        await expectRows(
          page,
          `SELECT status, deleted_at FROM linked_action_rules
           WHERE source_entity_id = (SELECT id FROM todos WHERE title = '${SOURCE}')`,
          (rows) => {
            expect(rows).toHaveLength(1);
            expect(rows[0].status).toBe('active');
            expect(rows[0].deleted_at).toBeNull();
          },
        );
      },
    },
  ],
});
