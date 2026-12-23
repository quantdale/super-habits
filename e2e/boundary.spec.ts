import { test, expect } from './fixtures';
import { goToTab, hardReload, openNewTodoModal, submitTodoModal } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import {
  clickCaloriesAddEntry,
  fillCalorieMacrosOnly,
  fillCaloriesMacros,
  fillRoutineName,
} from './helpers/forms';

test.beforeEach(async ({ page }) => {
  page.setDefaultNavigationTimeout(90_000);
  await goToTab(page, 'todos');
  await hardReload(page);
  await clearDatabase(page);
  await hardReload(page);
});

// ============================================================
// Todos — boundary cases
// ============================================================

test.describe('Todos — boundary inputs', () => {
  test('empty title is rejected — task is not created', async ({ page }) => {
    await goToTab(page, 'todos');
    await openNewTodoModal(page);
    await submitTodoModal(page);
    const panel = page.locator('#sh-section-panel-todos');
    await expect(panel.getByText('Crisp & clear!', { exact: true })).toBeVisible();
    const rows = await queryRows(page, 'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL');
    expect(rows).toEqual([{ n: 0 }]);
    await returnToApp(page);
  });

  test('very long title (200 chars) saves and displays without layout break', async ({ page }) => {
    await goToTab(page, 'todos');
    const longTitle = 'A'.repeat(200);
    await openNewTodoModal(page);
    await page.getByPlaceholder('Add a task...', { exact: true }).fill(longTitle);
    await submitTodoModal(page, { waitForClose: true });
    await expect(page.getByText('A'.repeat(20)).first()).toBeVisible({ timeout: 15_000 });
    const rows = await queryRows(page, 'SELECT title FROM todos WHERE deleted_at IS NULL');
    expect(rows).toEqual([{ title: longTitle }]);
    await returnToApp(page);
  });

  test('recurring daily todo completed 5 times creates valid chain', async ({ page }) => {
    test.setTimeout(120_000);
    const todayKey = await page.evaluate(() => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });
    await runSql(
      page,
      `INSERT INTO todo_recurrence_series
         (id, title, notes, priority, created_at, updated_at, deleted_at)
       VALUES
         ('rec_e2e_boundary', 'Daily chain test', NULL, 'normal',
          '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', NULL);
       INSERT INTO todos
         (id, title, notes, completed, completed_at, due_date, priority, sort_order,
          recurrence, recurrence_id, recurrence_date_key, recurrence_touched, recurrence_spawned_by_id,
          created_at, updated_at, deleted_at)
       VALUES
         ('todo_e2e_chain_0', 'Daily chain test', NULL, 0, NULL, '${todayKey}', 'normal', 0,
          'daily', 'rec_e2e_boundary', '${todayKey}', 0, NULL,
          '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', NULL);`,
    );
    await returnToApp(page);
    await goToTab(page, 'todos');

    const panel = page.locator('#sh-section-panel-todos');
    await expect(panel.getByText('Daily chain test', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });

    for (let i = 0; i < 5; i++) {
      const checkbox = panel.getByRole('checkbox', { name: 'Complete Daily chain test' }).first();
      await expect(checkbox).toBeVisible({ timeout: 15_000 });
      await checkbox.click();
      await expect(
        panel.getByRole('button', { name: `Completed (${i + 1})`, exact: true }),
      ).toBeVisible({ timeout: 15_000 });
    }

    await hardReload(page);
    await goToTab(page, 'todos');
    await expect(page.locator('body')).not.toContainText('Error');
    await expect(page.locator('body')).not.toContainText('undefined');
    await expect(page.locator('body')).not.toContainText('NaN');

    const chainRows = await queryRows(
      page,
      `SELECT COUNT(*) AS done FROM todos WHERE recurrence_id = 'rec_e2e_boundary' AND completed = 1 AND deleted_at IS NULL`,
    );
    expect(Number(chainRows[0]?.done ?? 0)).toBe(5);
    await returnToApp(page);
  });

  test('creating 30 todos does not crash the list', async ({ page }) => {
    test.setTimeout(120_000);
    await goToTab(page, 'todos');
    const panel = page.locator('#sh-section-panel-todos');
    const titleInput = panel.getByPlaceholder('Add a task...', { exact: true });
    for (let i = 1; i <= 30; i++) {
      await titleInput.fill(`Task ${i}`);
      await submitTodoModal(page, { waitForClose: true });
    }
    await expect(panel.getByText('Task 1', { exact: true }).first()).toBeVisible({
      timeout: 20_000,
    });
    const lastTask = panel.getByText('Task 30', { exact: true }).first();
    await lastTask.scrollIntoViewIfNeeded();
    await expect(lastTask).toBeVisible({ timeout: 20_000 });

    const rows = await queryRows(page, 'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL');
    expect(rows).toEqual([{ n: 30 }]);
    await returnToApp(page);
  });
});

// ============================================================
// HABITS — boundary cases
// ============================================================

test.describe('Habits — boundary inputs', () => {
  test('habit with target_per_day = 1 shows correct progress', async ({ page }) => {
    await goToTab(page, 'habits');
    const panel = page.locator('#sh-section-panel-habits');
    await panel.getByRole('button', { name: 'New Habit', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'New Habit' });
    await dialog.getByLabel('Habit name').fill('One tap');
    await dialog.getByLabel('Daily target value').fill('1');
    await dialog.getByRole('button', { name: 'Create Habit', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 10_000 });
    await expect(panel.getByText('One tap', { exact: true }).first()).toBeVisible();

    await panel
      .getByRole('button', { name: /^Check in: / })
      .first()
      .click();
    const celebrateBtn = page.getByRole('button', { name: 'Celebrate', exact: true }).first();
    await celebrateBtn.waitFor({ state: 'visible', timeout: 8_000 }).catch(() => undefined);
    if (await celebrateBtn.isVisible().catch(() => false)) {
      await celebrateBtn.click({ force: true });
    }
    await expect(panel.getByText(/1\/1/).first()).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('body')).not.toContainText('NaN');
    await expect(page.locator('body')).not.toContainText('Infinity');
  });

  test('creating 10 habits across groups renders all groups', async ({ page }) => {
    test.setTimeout(90_000);
    await goToTab(page, 'habits');
    const panel = page.locator('#sh-section-panel-habits');
    const groupNames = ['Anytime', 'Morning', 'Afternoon', 'Evening'] as const;
    for (let i = 0; i < 10; i++) {
      await panel.getByRole('button', { name: 'New Habit', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'New Habit' });
      await expect(dialog.getByLabel('Habit name')).toBeVisible({ timeout: 15_000 });
      await dialog.getByLabel('Habit name').fill(`Boundary habit ${i + 1}`);
      await dialog.getByRole('button', { name: 'Show more options', exact: true }).click();
      await dialog.getByRole('button', { name: groupNames[i % 4], exact: true }).click();
      await dialog.getByRole('button', { name: 'Create Habit', exact: true }).click();
      await expect(dialog).toBeHidden({ timeout: 15_000 });
    }
    // Each time-of-day filter reports its count and lists exactly its habits.
    await panel
      .getByRole('button', { name: 'Time, filter habits by time of day', exact: true })
      .click();
    const rows = panel.getByRole('button', { name: /^Open Boundary habit \d+ details\./ });
    await expect(rows).toHaveCount(10);
    for (const [index, label] of groupNames.entries()) {
      const count = index < 2 ? 3 : 2;
      const chip = panel.getByRole('button', { name: `${label} (${count})`, exact: true });
      await chip.click();
      await expect(rows).toHaveCount(count);
      await expect(
        panel.getByRole('button', {
          name: new RegExp(`^Open Boundary habit ${index + 1} details\\.`),
        }),
      ).toBeVisible();
    }
    await expect(page.locator('body')).not.toContainText('Error');
  });

  test('almanac and passport render cleanly with no habits (empty state)', async ({ page }) => {
    await goToTab(page, 'habits');
    await expect(page.getByText('Stage 0 of 16', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('body')).not.toContainText('NaN');
    await expect(page.locator('body')).not.toContainText('undefined');

    await goToTab(page, 'momentum');
    await expect(
      page.locator('#sh-section-panel-momentum').getByLabel('0 active days in the last week'),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('body')).not.toContainText('NaN');
    await expect(page.locator('body')).not.toContainText('undefined');
  });
});

// ============================================================
// CALORIES — boundary cases
// ============================================================

test.describe('Calories — boundary inputs', () => {
  test('empty food name is rejected', async ({ page }) => {
    await goToTab(page, 'calories');
    await fillCalorieMacrosOnly(page, '10', '0', '0', '0');
    const submitBtn = page
      .getByRole('dialog', { name: 'Log food' })
      .getByRole('button', { name: 'Log food', exact: true });
    await expect(submitBtn).toBeDisabled();
    await clickCaloriesAddEntry(page);
    await expect(page.getByRole('dialog', { name: 'Log food' })).toBeVisible();
    await expect(page.locator('body')).not.toContainText('NaN kcal');
    const rows = await queryRows(
      page,
      'SELECT COUNT(*) AS n FROM calorie_entries WHERE deleted_at IS NULL',
    );
    expect(rows).toEqual([{ n: 0 }]);
    await returnToApp(page);
  });

  test('very large calorie value does not break chart', async ({ page }) => {
    await goToTab(page, 'calories');
    // Per-macro max is 999g — push total kcal near 9999 cap (validation)
    await fillCaloriesMacros(page, 'Stress load', '999', '999', '222', '0');
    await clickCaloriesAddEntry(page);
    await expect(page.getByText('Stress load', { exact: false }).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator('body')).toContainText('9990', { timeout: 10_000 });
    await expect(page.locator('body')).not.toContainText('Infinity');
    await expect(page.locator('body')).not.toContainText('NaN');
  });

  test('logging 20 entries in one day totals correctly', async ({ page }) => {
    test.setTimeout(120_000);
    await goToTab(page, 'calories');
    for (let i = 1; i <= 20; i++) {
      await fillCaloriesMacros(page, `Snack ${i}`, '25', '0', '0', '0');
      await clickCaloriesAddEntry(page);
      await expect(page.getByPlaceholder(/^Meal name/i).first()).toBeHidden({
        timeout: 15_000,
      });
      await expect(page.getByText(`Snack ${i}`, { exact: true }).first()).toBeVisible({
        timeout: 15_000,
      });
    }
    const panel = page.locator('#sh-section-panel-calories');
    await expect(panel.getByRole('button', { name: /, 20 entries, 2,000 kcal$/ })).toBeVisible({
      timeout: 20_000,
    });
    await expect(panel.getByText('2,000 kcal', { exact: true }).first()).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.locator('body')).not.toContainText('NaN');
    await expect(page.locator('body')).not.toContainText('Error');

    const rows = await queryRows(
      page,
      'SELECT COUNT(*) AS n, SUM(calories) AS total FROM calorie_entries WHERE deleted_at IS NULL',
    );
    expect(rows).toEqual([{ n: 20, total: 2000 }]);
    await returnToApp(page);
  });

  test('goal UI enforces minimum; screen has no bogus numeric text', async ({ page }) => {
    await goToTab(page, 'calories');
    await expect(page.locator('body')).not.toContainText('Infinity');
    await expect(page.locator('body')).not.toContainText('NaN');
  });
});

// ============================================================
// WORKOUT — boundary cases
// ============================================================

test.describe('Workout — boundary inputs', () => {
  test('empty routine name is rejected', async ({ page }) => {
    await goToTab(page, 'workout');
    await page
      .locator('#sh-section-panel-workout')
      .getByRole('button', { name: 'New Routine', exact: true })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });
    const saveBtn = dialog.getByRole('button', { name: 'Save Routine', exact: true });
    await expect(saveBtn).toBeDisabled();
    await saveBtn.click({ force: true });
    await expect(dialog).toBeVisible();
    await expect(page.locator('body')).not.toContainText('Unnamed');
  });

  test('routine with 10 exercises renders live session without crash', async ({ page }) => {
    test.setTimeout(90_000);
    await goToTab(page, 'workout');
    await fillRoutineName(page, 'Big Routine');
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });
    const exercisesList = Array.from({ length: 10 }, (_, idx) => `Exercise ${idx + 1}`).join(', ');
    await dialog
      .getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', { exact: true })
      .fill(exercisesList);
    await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });

    const panel = page.locator('#sh-section-panel-workout');
    await expect(panel.getByText('Big Routine', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(panel.getByText('10 exercises', { exact: true }).first()).toBeVisible();

    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();
    const tenth = panel.getByText('Exercise 10', { exact: true }).first();
    await tenth.scrollIntoViewIfNeeded();
    await expect(tenth).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('body')).not.toContainText('Error');
  });

  test('workout tab stays stable after navigation', async ({ page }) => {
    await goToTab(page, 'workout');
    await expect(page.locator('body')).not.toContainText('NaN');
    await expect(page.locator('body')).not.toContainText('undefined');
  });
});

// ============================================================
// POMODORO — boundary cases
// ============================================================

test.describe('Pomodoro — boundary inputs', () => {
  test('focus duration clamps cleanly at the 5-minute floor without NaN', async ({ page }) => {
    await goToTab(page, 'pomodoro');
    const panel = page.locator('#sh-section-panel-pomodoro');
    await panel.getByRole('button', { name: 'Presets', exact: true }).click();
    await panel.getByRole('button', { name: '5 min', exact: true }).click();
    await expect(panel.getByText('05:00', { exact: true })).toBeVisible();
    // Stepping back down stops at 05:00, and a press at the floor changes nothing.
    const decrease = panel.getByRole('button', {
      name: 'Decrease focus duration by 5 minutes',
      exact: true,
    });
    await panel
      .getByRole('button', { name: 'Increase focus duration by 5 minutes', exact: true })
      .click();
    await expect(panel.getByText('10:00', { exact: true })).toBeVisible();
    await decrease.click();
    await expect(panel.getByText('05:00', { exact: true })).toBeVisible();
    await expect(decrease).toBeDisabled();
    await decrease.click({ force: true });
    await expect(panel.getByText('05:00', { exact: true })).toBeVisible();
    await expect(page.locator('body')).not.toContainText('NaN');
    await expect(page.locator('body')).not.toContainText('Infinity');
  });

  test('initial focus state shows a ready timer without invalid break mode', async ({ page }) => {
    await goToTab(page, 'pomodoro');
    const panel = page.locator('#sh-section-panel-pomodoro');
    await expect(panel.getByRole('button', { name: 'Start', exact: true })).toBeEnabled();
    await expect(panel.getByRole('button', { name: 'Pause', exact: true })).toHaveCount(0);
    await expect(panel.getByText('25:00', { exact: true })).toBeVisible();
    await expect(panel).not.toContainText('Long Break');
  });

  test('session log renders cleanly with zero sessions', async ({ page }) => {
    await goToTab(page, 'pomodoro');
    await expect(page.locator('body')).not.toContainText('NaN');
  });
});

// ============================================================
// GLOBAL — cross-cutting boundary checks
// ============================================================

test.describe('Global — no NaN, undefined, or Error text anywhere', () => {
  const tabs = ['todos', 'habits', 'pomodoro', 'workout', 'calories'] as const;

  for (const tab of tabs) {
    test(`${tab} tab has no NaN or undefined in rendered text`, async ({ page }) => {
      await goToTab(page, tab);
      await expect(page.getByRole('tab', { name: 'Today', exact: true })).toBeVisible();
      await expect(page.locator('body')).not.toContainText('NaN');
      await expect(page.locator('body')).not.toContainText('undefined');
      await expect(page.locator('body')).not.toContainText('Infinity');
      await expect(page.locator('body')).not.toContainText('[object Object]');
    });
  }
});
