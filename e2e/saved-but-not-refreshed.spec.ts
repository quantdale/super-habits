import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { fillRoutineName } from './helpers/forms';
import { queryRows, returnToApp } from './helpers/dbHarness';
import { seedSql } from './helpers/seed';

/**
 * What a list shows must follow what SQLite holds.
 *
 * 1. A linked action that changes another list shows on Today at once, and so does its undo.
 * 2. A save whose follow-up read fails is still reported as saved, so nobody saves it twice.
 */

/** Makes the matching list reads fail inside the real SQLite worker while switched on. */
async function installReadFailure(page: Page, table: 'habits' | 'todos' | 'workout_routines') {
  await page.addInitScript((name) => {
    const list = new RegExp(`^SELECT \\* FROM ${name}\\s+WHERE deleted_at IS NULL\\s+ORDER BY`);
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: never[]) {
      const data = (message as { data?: { source?: string } } | null)?.data;
      if (sessionStorage.getItem('failReads') && list.test(data?.source ?? '')) {
        data!.source = 'SELECT * FROM unreadable_table';
      }
      return send.call(this, message, ...rest);
    };
  }, table);
}

const failReads = (page: Page, on: boolean) =>
  page.evaluate((value) => {
    if (value) sessionStorage.setItem('failReads', '1');
    else sessionStorage.removeItem('failReads');
  }, on);

const SAVED = /Your change was saved, but the list could not be refreshed/;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
});

test('ticking a linked task on Today moves the habit count, and un-ticking moves it back', async ({
  page,
}) => {
  await goToTab(page, 'overview');
  await clearDatabase(page);
  const created = '2026-01-01T00:00:00.000Z';
  await seedSql(
    page,
    `INSERT INTO habits
       (id, name, target_per_day, category, icon, color, status, rule_history, lifecycle_history,
        created_at, updated_at)
     VALUES ('habit_linked', 'Read', 3, 'anytime', 'menu-book', '#3282F6', 'active',
       '[{"effective_from_date":"2026-01-01","weekdays":[1,2,3,4,5,6,7],"target_per_day":3}]',
       '[]', '${created}', '${created}');
     INSERT INTO todos (id, title, completed, priority, sort_order, created_at, updated_at)
     VALUES ('todo_linked', 'Chapter one', 0, 'normal', 1, '${created}', '${created}');
     INSERT INTO linked_action_rules
       (id, status, direction_policy, source_feature, source_entity_type, source_entity_id,
        trigger_type, target_feature, target_entity_type, target_entity_id, effect_type,
        effect_payload, created_at, updated_at)
     VALUES ('link_today', 'active', 'one_way', 'todos', 'todo', 'todo_linked', 'todo.completed',
       'habits', 'habit', 'habit_linked', 'habit.increment',
       '{"amount":1,"dateStrategy":"source_date"}', '${created}', '${created}');`,
  );
  await returnToApp(page);
  await goToTab(page, 'overview');

  const today = page.locator('#sh-section-panel-overview');
  await expect(today.getByText('0/3 today', { exact: true })).toBeVisible({ timeout: 20_000 });
  await today.getByRole('checkbox', { name: 'Complete Chapter one', exact: true }).click();
  await expect(today.getByText('1/3 today', { exact: true })).toBeVisible({ timeout: 5_000 });

  await today.getByRole('button', { name: 'Completed today (1)' }).click();
  await today.getByRole('checkbox', { name: 'Reopen Chapter one', exact: true }).click();
  await expect(today.getByText('0/3 today', { exact: true })).toBeVisible({ timeout: 5_000 });

  // One credit was given and taken back.
  expect(await queryRows(page, 'SELECT status FROM linked_action_executions')).toEqual([
    { status: 'reversed' },
  ]);
  expect(await queryRows(page, 'SELECT count FROM habit_completions')).toEqual([]);
});

test('a task whose list cannot refresh is saved once, and Retry shows it', async ({ page }) => {
  await installReadFailure(page, 'todos');
  await goToTab(page, 'overview');
  await clearDatabase(page);
  await goToTab(page, 'overview');
  const input = page.getByRole('textbox', { name: 'Add a task for today', exact: true });

  await failReads(page, true);
  await input.fill('Post the letter');
  await input.press('Enter');
  await expect(page.getByText(SAVED).first()).toBeVisible({ timeout: 15_000 });
  await expect(input).toHaveValue('');
  await expect(page.getByText(/^Not saved:/)).toHaveCount(0);

  await failReads(page, false);
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByText(SAVED)).toHaveCount(0);
  await expect(
    page.getByRole('checkbox', { name: 'Complete Post the letter', exact: true }),
  ).toBeVisible();
  expect(await queryRows(page, 'SELECT title FROM todos')).toEqual([{ title: 'Post the letter' }]);
});

/** Holds task inserts while `holdInserts` is set, then fails them while `failInserts` is set. */
async function holdTaskInserts(page: Page) {
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: never[]) {
      const data = (message as { data?: { source?: string } } | null)?.data;
      if (!/^\s*INSERT INTO todos/.test(data?.source ?? '')) {
        return send.call(this, message, ...rest);
      }
      const timer = setInterval(() => {
        if (sessionStorage.getItem('holdInserts')) return;
        clearInterval(timer);
        if (sessionStorage.getItem('failInserts')) {
          data!.source = 'INSERT INTO unwritable_table VALUES (1)';
        }
        send.call(this, message, ...rest);
      }, 50);
    };
  });
}

const setFlag = (page: Page, key: 'holdInserts' | 'failInserts', on: boolean) =>
  page.evaluate(
    ([name, value]) =>
      value ? sessionStorage.setItem(name, '1') : sessionStorage.removeItem(name),
    [key, on] as const,
  );

for (const [section, placeholder] of [
  ['overview', 'Add a task and press Enter...'],
  ['todos', 'Add a task...'],
] as const) {
  test(`${section}: failed saves are named even while the next task is typed`, async ({ page }) => {
    await holdTaskInserts(page);
    await goToTab(page, section);
    await clearDatabase(page);
    await goToTab(page, section);
    const panel = page.locator(`#sh-section-panel-${section}`);
    const input = panel.getByPlaceholder(placeholder, { exact: true });
    await setFlag(page, 'holdInserts', true);
    await setFlag(page, 'failInserts', true);

    await input.click();
    await page.keyboard.type('Call the bank');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    // Today empties the field only once the task is saved.
    if (section === 'overview') await expect(input).toHaveValue('Call the bank');
    await page.keyboard.type('Buy milk');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Read');
    await expect(input).toHaveValue('Read');

    await setFlag(page, 'holdInserts', false);
    await expect(page.getByText('Not saved: "Call the bank", "Buy milk"').first()).toBeVisible();
    await expect(input).toHaveValue('Read');

    await setFlag(page, 'failInserts', false);
    await input.press('Enter');
    await expect(panel.getByRole('checkbox', { name: 'Complete Read', exact: true })).toBeVisible();
    await expect(input).toHaveValue('');
    expect(await queryRows(page, 'SELECT title FROM todos')).toEqual([{ title: 'Read' }]);
  });
}

test('Today names each failed task when the next is typed after the message', async ({ page }) => {
  await holdTaskInserts(page);
  await goToTab(page, 'overview');
  await clearDatabase(page);
  await goToTab(page, 'overview');
  const panel = page.locator('#sh-section-panel-overview');
  await setFlag(page, 'failInserts', true);
  await panel.getByLabel('Add a task for today').click();
  await page.keyboard.type('One');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Not saved: "One"', { exact: true }).first()).toBeVisible();
  await page.keyboard.type('Two');
  await page.keyboard.press('Enter');
  const both = page.getByText('Not saved: "One", "Two"', { exact: true }).first();
  await expect(both).toBeVisible();

  await setFlag(page, 'failInserts', false);
  await page.keyboard.type('Three');
  await page.keyboard.press('Enter');
  await expect(panel.getByRole('checkbox', { name: 'Complete Three', exact: true })).toBeVisible();
  await expect(both).toBeVisible();
});

test('the New Habit dialog closes after a save whose list cannot refresh', async ({ page }) => {
  await installReadFailure(page, 'habits');
  await goToTab(page, 'habits');
  await clearDatabase(page);
  await goToTab(page, 'habits');
  const panel = page.locator('#sh-section-panel-habits');
  await panel.getByRole('button', { name: 'New Habit', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'New Habit' });
  await dialog.getByLabel('Habit name').fill('Read');

  await failReads(page, true);
  await dialog.getByRole('button', { name: 'Create Habit', exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 15_000 });
  await expect(page.getByText(/could not be loaded \(habits\)/).first()).toBeVisible();
  await expect(page.getByText('Habit not saved', { exact: true })).toHaveCount(0);

  await failReads(page, false);
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(panel.getByText('Read', { exact: true }).first()).toBeVisible();
  expect(await queryRows(page, 'SELECT name FROM habits')).toEqual([{ name: 'Read' }]);
});

test('the Create Routine dialog closes after a save whose list cannot refresh', async ({
  page,
}) => {
  await installReadFailure(page, 'workout_routines');
  await goToTab(page, 'workout');
  await clearDatabase(page);
  await goToTab(page, 'workout');
  await fillRoutineName(page, 'Push Day');
  const dialog = page.getByRole('dialog', { name: 'Create Routine' });

  await failReads(page, true);
  await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 15_000 });
  await expect(page.getByText(SAVED).first()).toBeVisible();
  await expect(page.getByText('Routine not saved', { exact: true })).toHaveCount(0);

  await failReads(page, false);
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(
    page.locator('#sh-section-panel-workout').getByText('Push Day', { exact: true }).first(),
  ).toBeVisible();
  expect(await queryRows(page, 'SELECT name FROM workout_routines')).toEqual([
    { name: 'Push Day' },
  ]);
});
