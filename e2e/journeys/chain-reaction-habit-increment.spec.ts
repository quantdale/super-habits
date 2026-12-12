import { expect, type Page } from '@playwright/test';
import { defineJourney } from '../helpers/journey';
import { ACTIVE_SECTION_SELECTOR, expectRows, switchSection } from '../helpers/oracles';
import { resetAll } from '../helpers/reset';
import { returnToApp } from '../helpers/dbHarness';
import { openNewTodoModal, submitTodoModal } from '../helpers/navigation';

/**
 * Linked Actions P0 regression: a todo.completed → habit.increment rule may
 * fire once per source/day, even when untick → tick creates fresh event and
 * chain ids. The rule is authored through the real todo editor and all
 * correctness assertions use SQLite row oracles.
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
    .getByRole('checkbox', { name: new RegExp(`^Mark (?:in)?complete: ${escapedTitle}$`) });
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
                .find((element) =>
                  (element.getAttribute('aria-label') ?? '').endsWith(`: ${target}`),
                )
                ?.getAttribute('aria-checked') ?? null,
            title,
          );
        // Completing a pending todo moves it to Completed, and uncompleting a
        // todo on the Completed tab moves it back to All, so its checkbox leaves
        // the current list when the refresh commits.
        return current === expected || current === null;
      },
      { timeout: 15_000 },
    )
    .toBe(true);
}

async function ensureCompletedShown(page: Page): Promise<void> {
  const show = page.getByText(/^Show completed/);
  await expect(show)
    .toBeVisible({ timeout: 15_000 })
    .catch(() => {
      // The completed section is already visible when there is no toggle.
    });
  if ((await show.count()) > 0) {
    await show.click({ force: true });
    await expect(page.getByRole('button', { name: 'Completed', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  }
}

async function createTargetHabit(page: Page): Promise<void> {
  await switchSection(page, 'habits');
  await expect(page.getByText(/Today's consistency/i)).toBeVisible({ timeout: 15_000 });
  await page.getByLabel('Add habit').click({ force: true });
  await page.getByLabel('Habit name').fill(TARGET);
  await page.getByText('Create habit', { exact: true }).locator('..').click({ force: true });
  await expect(page.getByText(TARGET, { exact: true }).first()).toBeVisible();
}

async function authorIncrementRule(page: Page): Promise<void> {
  await openNewTodoModal(page);
  await page.getByPlaceholder(/Add a task/i).fill(SOURCE);
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Add linked action', exact: true })
    .click({ force: true });
  await expect(page.getByText('Task completed', { exact: true })).toBeVisible();
  await page.getByText('Task completed', { exact: true }).click({ force: true });

  const editorDialog = page.getByRole('dialog');
  await editorDialog.getByText('Habits', { exact: true }).click({ force: true });
  await editorDialog
    .getByText('Choose target item', { exact: true })
    .locator('..')
    .click({ force: true });

  const targetPickerDialog = page
    .getByRole('dialog')
    .filter({ hasText: 'Linked Actions target picker' });
  await targetPickerDialog.getByText(TARGET, { exact: true }).click({ force: true });
  await targetPickerDialog
    .getByText('Use existing habit', { exact: true })
    .locator('..')
    .click({ force: true });

  await page.getByText('Increment target habit', { exact: true }).click({ force: true });
  await submitTodoModal(page);
}

defineJourney({
  persona: 'P3 — Priya, the Power User',
  goal: 'habit increment linked action fires once per source completion day',
  risks: ['R4'],
  steps: [
    {
      name: 'setup: reset, create target habit, and author the increment rule',
      run: async ({ page }) => {
        await resetAll(page);
        await returnToApp(page);
        await createTargetHabit(page);
        await switchSection(page, 'todos');
        await authorIncrementRule(page);
        await expect(page.getByText(SOURCE, { exact: true }).first()).toBeVisible();
      },
    },
    {
      name: 'complete source: target habit increments exactly once',
      run: async ({ page }) => {
        await toggleTodo(page, SOURCE);
        await expect(page.getByText(`Added progress to ${TARGET}.`, { exact: true })).toBeVisible();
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
        await ensureCompletedShown(page);
        await toggleTodo(page, SOURCE);
        await expect(page.getByText('1 left', { exact: true })).toBeVisible({ timeout: 10_000 });
        await page.getByRole('button', { name: 'All', exact: true }).click();
        await toggleTodo(page, SOURCE);
        await expect(page.getByText('0 left', { exact: true })).toBeVisible({ timeout: 10_000 });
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
