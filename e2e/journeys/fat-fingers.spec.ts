import { expect, type Page } from '@playwright/test';
import { defineJourney } from '../helpers/journey';
import { resetAll } from '../helpers/reset';
import { returnToApp } from '../helpers/dbHarness';
import { expectRows, expectUnchanged, switchSection } from '../helpers/oracles';
import { openNewTodoModal, submitTodoModal } from '../helpers/navigation';
import { fillRoutineName } from '../helpers/forms';
import { rapidPress } from '../helpers/gestures';

/**
 * J7 — "Fat fingers" (P4, error-prone-user persona).
 *
 * The user double-taps, submits empty/over-length forms, deletes the wrong
 * item, cancels a delete, toggles across tabs, and reloads mid-save /
 * mid-session. The invariant everywhere is ONE row or ZERO, never TWO.
 *
 * Each scenario is asserted with a row-level oracle (SELECT COUNT) against the
 * real SQLite database, plus a negative oracle (expectUnchanged) where "nothing
 * must change" is the contract.
 */

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function dismissMilestoneIfOpen(page: Page): Promise<void> {
  const cta = page
    .getByRole('button', {
      name: /^(?:Celebrate|Celebrate & Continue|Admire Conservatory|Lock In Gains|Continue|Keep the streak going)$/,
    })
    .first();
  if ((await cta.count()) > 0 && (await cta.isVisible().catch(() => false))) {
    await cta.click();
    await cta.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => {});
  }
}

/** Open V2 HabitGardenScreen's New Habit modal and create a habit through the real UI. */
async function createHabitViaUi(page: Page, name: string, target = 1): Promise<void> {
  const panel = page.locator('#sh-section-panel-habits');
  const nameField = page.getByLabel('Habit name');
  await panel.getByRole('button', { name: 'Add habit', exact: true }).first().click();
  await nameField.waitFor({ state: 'visible', timeout: 8_000 });
  await nameField.fill(name);
  await page.getByLabel('Daily target value').fill(String(target));
  await page.getByRole('button', { name: 'Create Habit', exact: true }).click();
  await expect(panel.getByText(name, { exact: true }).first()).toBeVisible({ timeout: 15_000 });
}

/** Toggle a todo's completion through its V2 semantic checkbox and wait for commit. */
async function toggleTodoCompletion(page: Page, title: string): Promise<void> {
  const panel = page.locator('#sh-section-panel-todos');
  const checkbox = panel.getByRole('checkbox', {
    name: new RegExp(`^(?:Complete|Reopen) ${escapeRegExp(title)}$`),
  });
  await expect(checkbox).toBeVisible({ timeout: 15_000 });
  const oldLabel = (await checkbox.getAttribute('aria-label')) ?? '';
  await checkbox.click({ force: true });
  await expect(panel.getByRole('checkbox', { name: oldLabel, exact: true })).toHaveCount(0, {
    timeout: 15_000,
  });
}

/** Open habit detail inspector and click Remove to open the confirmation modal. */
async function enterHabitRemoveConfirm(page: Page, habitName: string): Promise<void> {
  const panel = page.locator('#sh-section-panel-habits');
  await panel
    .getByRole('button', { name: new RegExp(`^Open ${escapeRegExp(habitName)} details\\.`) })
    .first()
    .click();
  const detailDialog = page.getByRole('dialog').filter({ hasText: habitName }).first();
  await detailDialog.getByRole('button', { name: 'Remove', exact: true }).click();
}

async function cancelRemoveDialog(page: Page): Promise<void> {
  const cancel = page.getByRole('button', { name: 'Cancel', exact: true }).last();
  await expect(cancel).toBeVisible();
  await cancel.click();
  const closeDetails = page.getByRole('button', { name: 'Close habit details', exact: true });
  if (await closeDetails.isVisible().catch(() => false)) {
    await closeDetails.click();
  }
}

async function confirmRemoveDialog(page: Page, label: string): Promise<void> {
  const confirm = page.getByRole('button', { name: label, exact: true });
  await expect(confirm).toBeVisible();
  await confirm.click();
  await expect(confirm).toBeHidden({ timeout: 15_000 });
}

defineJourney({
  persona: 'P4 — Sam, the Error-Prone User',
  goal: 'fat-fingers: double-submit, double-increment, empty/over-length input, delete-cancel/wrong-item, repeat toggle, reload mid-save — one row or zero, never two',
  risks: ['R5', 'R8'],
  tags: ['@p4'],
  steps: [
    {
      name: 'reset to a clean device and confirm the empty baseline across all synced + local tables',
      run: async ({ page }) => {
        await resetAll(page);
        await returnToApp(page);
        await expectRows(
          page,
          'SELECT (SELECT COUNT(*) FROM todos WHERE deleted_at IS NULL) AS todos, (SELECT COUNT(*) FROM habits WHERE deleted_at IS NULL) AS habits, (SELECT COUNT(*) FROM habit_completions) AS completions, (SELECT COUNT(*) FROM calorie_entries WHERE deleted_at IS NULL) AS calories, (SELECT COUNT(*) FROM pomodoro_sessions) AS pomodoros, (SELECT COUNT(*) FROM workout_logs) AS logs',
          (rows) => {
            expect(Number(rows[0]?.todos ?? 0)).toBe(0);
            expect(Number(rows[0]?.habits ?? 0)).toBe(0);
            expect(Number(rows[0]?.completions ?? 0)).toBe(0);
            expect(Number(rows[0]?.calories ?? 0)).toBe(0);
            expect(Number(rows[0]?.pomodoros ?? 0)).toBe(0);
            expect(Number(rows[0]?.logs ?? 0)).toBe(0);
          },
        );
      },
    },
    {
      name: 'empty title is rejected and writes NO row',
      run: async ({ page }) => {
        await expectUnchanged(
          page,
          'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL',
          async (p) => {
            await switchSection(p, 'todos');
            await openNewTodoModal(p);
            await submitTodoModal(p);
            await expect(
              p
                .locator('#sh-section-panel-todos')
                .getByPlaceholder('Add a task...', { exact: true }),
            ).toHaveValue('');
          },
        );
      },
    },
    {
      name: 'over-length title is rejected with a message and writes NO row',
      run: async ({ page }) => {
        await expectUnchanged(
          page,
          'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL',
          async (p) => {
            await switchSection(p, 'todos');
            const panel = p.locator('#sh-section-panel-todos');
            await openNewTodoModal(p);
            const titleInput = panel.getByPlaceholder('Add a task...', { exact: true });
            await titleInput.fill('A'.repeat(201));
            await submitTodoModal(p);
            await expect(
              p.getByRole('alert').getByText('Title must be 200 characters or less.'),
            ).toBeVisible({ timeout: 10_000 });
            await titleInput.fill('');
          },
        );
      },
    },
    {
      name: 'double-increment a habit: ONE completion row, count incremented twice (never two rows)',
      run: async ({ page }) => {
        await returnToApp(page);
        await switchSection(page, 'habits');
        await createHabitViaUi(page, 'Double-tap habit', 2);
        const panel = page.locator('#sh-section-panel-habits');
        const detailsBtn = panel
          .getByRole('button', { name: /^Open Double-tap habit details\./ })
          .first();
        await expect(detailsBtn).toBeVisible();
        const checkInBtn = detailsBtn
          .locator('..')
          .getByRole('button', { name: /^Check in \+1 \(0\/2\)$/ })
          .first();
        await rapidPress(checkInBtn, 2);
        await expect(detailsBtn).toHaveAttribute(
          'aria-label',
          /Open Double-tap habit details\. 2 of 2/,
          { timeout: 10_000 },
        );
        await dismissMilestoneIfOpen(page);
        await expectRows(
          page,
          "SELECT COUNT(*) AS n, COALESCE(SUM(count), 0) AS total FROM habit_completions WHERE habit_id = (SELECT id FROM habits WHERE name = 'Double-tap habit' AND deleted_at IS NULL)",
          (rows) => {
            expect(Number(rows[0]?.n ?? 0)).toBe(1);
            expect(Number(rows[0]?.total ?? 0)).toBe(2);
          },
        );
      },
    },
    {
      name: 'cancelling a habit delete leaves the row unchanged (negative oracle)',
      run: async ({ page }) => {
        await expectUnchanged(
          page,
          "SELECT id, name, deleted_at FROM habits WHERE name = 'Double-tap habit'",
          async (p) => {
            await switchSection(p, 'habits');
            await enterHabitRemoveConfirm(p, 'Double-tap habit');
            await cancelRemoveDialog(p);
            await expect(
              p
                .locator('#sh-section-panel-habits')
                .getByText('Double-tap habit', { exact: true })
                .first(),
            ).toBeVisible();
          },
        );
      },
    },
    {
      name: 'delete-the-wrong-item: confirming one delete leaves the neighbour untouched and soft-deletes the target',
      run: async ({ page }) => {
        await returnToApp(page);
        await switchSection(page, 'habits');
        await createHabitViaUi(page, 'Neighbour habit');
        await enterHabitRemoveConfirm(page, 'Double-tap habit');
        await confirmRemoveDialog(page, 'Remove Habit');
        await expect(
          page.locator('#sh-section-panel-habits').getByText('Double-tap habit', { exact: true }),
        ).toHaveCount(0, { timeout: 15_000 });

        await expectRows(
          page,
          "SELECT COUNT(*) AS n FROM habits WHERE name = 'Double-tap habit' AND deleted_at IS NOT NULL",
          (rows) => {
            expect(Number(rows[0]?.n ?? 0)).toBe(1);
          },
        );
        await expectRows(
          page,
          "SELECT COUNT(*) AS n FROM habits WHERE name = 'Neighbour habit' AND deleted_at IS NULL",
          (rows) => {
            expect(Number(rows[0]?.n ?? 0)).toBe(1);
          },
        );
      },
    },
    {
      name: 'repeated completion round-trip updates in place, exactly one row (no duplicate)',
      run: async ({ page }) => {
        await returnToApp(page);
        await switchSection(page, 'todos');
        const panel = page.locator('#sh-section-panel-todos');
        await openNewTodoModal(page);
        await panel.getByPlaceholder('Add a task...', { exact: true }).fill('Stale edit target');
        await submitTodoModal(page, { waitForClose: true });
        await expect(panel.getByText('Stale edit target', { exact: true }).first()).toBeVisible();

        // Complete -> Completed tab -> Reopen -> Open tab -> Complete again.
        await toggleTodoCompletion(page, 'Stale edit target');
        await expect(panel.getByRole('button', { name: 'Open (0)', exact: true })).toBeVisible();
        await panel.getByRole('button', { name: 'Completed (1)', exact: true }).click();
        await expect(panel.getByText('Stale edit target', { exact: true }).first()).toBeVisible();
        await toggleTodoCompletion(page, 'Stale edit target');
        await panel.getByRole('button', { name: 'Open (1)', exact: true }).click();
        await toggleTodoCompletion(page, 'Stale edit target');
        await expect(
          panel.getByRole('button', { name: 'Completed (1)', exact: true }),
        ).toBeVisible();

        await expectRows(
          page,
          "SELECT COUNT(*) AS n, MIN(completed) AS completed FROM todos WHERE title = 'Stale edit target' AND deleted_at IS NULL",
          (rows) => {
            expect(Number(rows[0]?.n ?? 0)).toBe(1);
            expect(Number(rows[0]?.completed ?? 0)).toBe(1);
          },
        );
      },
    },
    {
      name: 'reload mid-save: exactly one row or zero, never two; app still usable after reload',
      run: async ({ page }) => {
        await returnToApp(page);
        await switchSection(page, 'todos');
        const panel = page.locator('#sh-section-panel-todos');
        await openNewTodoModal(page);
        await panel.getByPlaceholder('Add a task...', { exact: true }).fill('Mid-save todo');
        // Click submit and reload without waiting for the input to clear.
        await panel
          .getByRole('button', { name: 'Add', exact: true })
          .first()
          .click({ force: true });
        await page.reload({ waitUntil: 'domcontentloaded' });
        await returnToApp(page);
        await expect(page.getByRole('tab', { name: 'Today', exact: true })).toBeVisible();
        await expectRows(
          page,
          "SELECT COUNT(*) AS n FROM todos WHERE title = 'Mid-save todo' AND deleted_at IS NULL",
          (rows) => {
            expect(Number(rows[0]?.n ?? 0)).toBeLessThanOrEqual(1);
          },
        );
      },
    },
    {
      name: 'D11: reload mid-timer recovers the session and logs NO pomodoro_sessions row, nor does discarding it',
      run: async ({ page }) => {
        await returnToApp(page);
        await switchSection(page, 'pomodoro');
        const panel = page.locator('#sh-section-panel-pomodoro');
        await panel.getByRole('button', { name: 'Start', exact: true }).click();
        const pause = panel.getByRole('button', { name: 'Pause', exact: true });
        await expect(pause).toBeEnabled({ timeout: 5_000 });
        await page.waitForTimeout(2_000);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await returnToApp(page);
        const expectNoSessions = () =>
          expectRows(page, 'SELECT COUNT(*) AS n FROM pomodoro_sessions', (rows) => {
            expect(Number(rows[0]?.n ?? 0)).toBe(0);
          });
        await expectNoSessions();

        await returnToApp(page);
        await switchSection(page, 'pomodoro');
        await expect(pause).toBeEnabled({ timeout: 15_000 });
        await panel.getByRole('button', { name: 'Discard session', exact: true }).click();
        await page
          .getByRole('dialog', { name: 'Discard this session?' })
          .getByRole('button', { name: 'Discard', exact: true })
          .click();
        await expect(panel.getByRole('button', { name: 'Start', exact: true })).toBeEnabled();
        await expectNoSessions();
      },
    },
    {
      name: 'D11: an abandoned workout session logs NO workout_logs row',
      run: async ({ page }) => {
        await returnToApp(page);
        await switchSection(page, 'workout');
        const panel = page.locator('#sh-section-panel-workout');
        await fillRoutineName(page, 'Abandoned routine');
        await page
          .getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', { exact: true })
          .fill('Squats');
        await page.getByRole('button', { name: 'Save Routine', exact: true }).click();
        await expect(panel.getByText('Abandoned routine', { exact: true }).first()).toBeVisible({
          timeout: 15_000,
        });

        await panel
          .getByRole('button', { name: 'Launch Live Session', exact: true })
          .first()
          .click();
        await expect(panel.getByText('LIVE SESSION', { exact: true })).toBeVisible({
          timeout: 15_000,
        });
        await expect(panel.getByText('Abandoned routine', { exact: true }).first()).toBeVisible();
        await page.waitForTimeout(1_500);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await returnToApp(page);

        await expectRows(page, 'SELECT COUNT(*) AS n FROM workout_logs', (rows) => {
          expect(Number(rows[0]?.n ?? 0)).toBe(0);
        });
        await expectRows(page, 'SELECT COUNT(*) AS n FROM workout_session_exercises', (rows) => {
          expect(Number(rows[0]?.n ?? 0)).toBe(0);
        });
      },
    },
    {
      name: 'double-submit add-todo lands exactly ONE row (never two)',
      run: async ({ page }) => {
        await returnToApp(page);
        await switchSection(page, 'todos');
        const panel = page.locator('#sh-section-panel-todos');
        await openNewTodoModal(page);
        await panel.getByPlaceholder('Add a task...', { exact: true }).fill('Double-submit todo');
        const submit = panel.getByRole('button', { name: 'Add', exact: true }).first();
        await rapidPress(submit, 2);
        await expect(panel.getByText('Double-submit todo', { exact: true }).first()).toBeVisible({
          timeout: 15_000,
        });
        await expectRows(
          page,
          "SELECT COUNT(*) AS n FROM todos WHERE title = 'Double-submit todo' AND deleted_at IS NULL",
          (rows) => {
            expect(Number(rows[0]?.n ?? 0)).toBe(1);
          },
        );
      },
    },
    {
      name: 'inline quick-add input: two same-tick presses and one Enter keypress land exactly ONE row each',
      run: async ({ page }) => {
        await returnToApp(page);
        await switchSection(page, 'overview');
        const overviewPanel = page.locator('#sh-section-panel-overview');
        const inlineInput = overviewPanel.getByPlaceholder('Add a task and press Enter...', {
          exact: true,
        });
        await expect(inlineInput).toBeVisible();

        // (a) Two complete presses in the same tick on SanctuaryHome inline Add.
        await inlineInput.fill('Inline double-submit');
        const inlineAdd = overviewPanel.getByRole('button', { name: 'Add', exact: true }).first();
        await rapidPress(inlineAdd, 2);
        await expect(inlineInput).toHaveValue('', { timeout: 15_000 });
        await expectRows(
          page,
          "SELECT COUNT(*) AS n FROM todos WHERE title = 'Inline double-submit' AND deleted_at IS NULL",
          (rows) => {
            expect(Number(rows[0]?.n ?? 0)).toBe(1);
          },
        );

        // (b) The keyboard Enter submit path writes exactly one row.
        await returnToApp(page);
        await switchSection(page, 'overview');
        await expect(inlineInput).toBeVisible();
        await inlineInput.fill('Inline enter-submit');
        await inlineInput.press('Enter');
        await expect(inlineInput).toHaveValue('', { timeout: 15_000 });
        await expectRows(
          page,
          "SELECT COUNT(*) AS n FROM todos WHERE title = 'Inline enter-submit' AND deleted_at IS NULL",
          (rows) => {
            expect(Number(rows[0]?.n ?? 0)).toBe(1);
          },
        );
      },
    },
    {
      name: 'two identical quick captures: deleting ONE removes only that row and keeps the other',
      run: async ({ page }) => {
        await returnToApp(page);

        const captureMeal = async () => {
          await page.getByRole('button', { name: 'Quick Add', exact: true }).first().click();
          const dialog = page.getByRole('dialog').filter({ hasText: 'Add to Your Day' }).first();
          await expect(dialog).toBeVisible({ timeout: 10_000 });
          await dialog.getByRole('button', { name: 'Meal', exact: true }).click();
          await dialog.getByLabel('Meal name').fill('Double capture');
          await dialog.getByLabel('Calories (kcal)').fill('250');
          await dialog.getByRole('button', { name: 'Lunch', exact: true }).click();
          await dialog.getByRole('button', { name: 'Capture', exact: true }).click();
          await expect(dialog).toBeHidden({ timeout: 15_000 });
        };

        await captureMeal();
        await captureMeal();

        await switchSection(page, 'calories');
        const caloriesPanel = page.locator('#sh-section-panel-calories');
        const removeButtons = caloriesPanel.getByRole('button', {
          name: 'Remove Double capture',
          exact: true,
        });
        await expect(removeButtons).toHaveCount(2, { timeout: 15_000 });
        // Remove the older capture (last in newest-first order) and confirm.
        await removeButtons.last().click();
        await page.getByRole('button', { name: 'Remove Meal', exact: true }).click();
        await expect(removeButtons).toHaveCount(1, { timeout: 15_000 });

        // Exactly one active matching row remains in SQLite (and one soft-deleted).
        await expectRows(
          page,
          "SELECT id, food_name, calories, meal_type FROM calorie_entries WHERE deleted_at IS NULL AND food_name = 'Double capture' ORDER BY created_at ASC",
          (rows) => {
            expect(rows).toHaveLength(1);
            expect(rows[0]?.food_name).toBe('Double capture');
            expect(Number(rows[0]?.calories)).toBe(250);
            expect(rows[0]?.meal_type).toBe('lunch');
          },
        );
        await expectRows(
          page,
          "SELECT COUNT(*) AS n FROM calorie_entries WHERE deleted_at IS NOT NULL AND food_name = 'Double capture'",
          (rows) => {
            expect(Number(rows[0]?.n ?? 0)).toBe(1);
          },
        );
      },
    },
  ],
});
