import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { openSettingsScreen } from './helpers/commandObservation';
import { clearDatabase } from './helpers/db';
import { queryRows, runSql } from './helpers/dbHarness';
import { goToTab } from './helpers/navigation';

/**
 * Workout defaults and the workout reminder share one stored value, and each control saves
 * the whole of it. A read that fails must therefore stop the save and be shown, or the
 * defaults it falls back on would replace the other choices.
 */
const STORED = {
  effortScale: 'rir',
  goalWeight: null,
  workoutReminder: { enabled: true, time: { hour: 18, minute: 30 } },
  trainingWeightUnit: 'lb',
};

/** While switched on, reading the workout preferences fails inside the real SQLite worker. */
async function installReadFailure(page: Page) {
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: never[]) {
      const data = (message as { data?: { bindParams?: object; nativeStatementId?: number } })
        ?.data;
      const params = Object.values(data?.bindParams ?? {});
      // The read binds only the key; a save also binds the value.
      const reads = params.length === 1 && params[0] === 'workout_preferences';
      if (reads && sessionStorage.getItem('failReads')) data!.nativeStatementId = -1;
      return send.call(this, message, ...rest);
    };
  });
}

const failReads = (page: Page, on: boolean) =>
  page.evaluate((value) => {
    if (value) sessionStorage.setItem('failReads', '1');
    else sessionStorage.removeItem('failReads');
  }, on);

async function expectStoredUnchanged(page: Page) {
  await failReads(page, false);
  const rows = await queryRows(
    page,
    `SELECT value FROM app_meta WHERE key = 'workout_preferences'`,
  );
  expect(rows.map((row) => JSON.parse(String(row.value)))).toEqual([STORED]);
}

test.beforeEach(async ({ page }) => {
  await installReadFailure(page);
  await goToTab(page, 'overview');
  await clearDatabase(page);
  await runSql(
    page,
    `INSERT INTO app_meta (key, value) VALUES ('workout_preferences', '${JSON.stringify(STORED)}')`,
  );
  await openSettingsScreen(page);
});

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const reminder = (page: Page) =>
  page.getByRole('switch', { name: 'Workout-day reminder', exact: true });

for (const { change, press, message } of [
  {
    change: 'effort scale',
    press: (page: Page) => button(page, 'Set effort scale RPE').click(),
    message: 'Unable to save the effort scale right now.',
  },
  {
    change: 'weight unit',
    press: (page: Page) => button(page, 'Training weight unit kg').click(),
    message: 'Unable to save the training weight unit right now.',
  },
  {
    change: 'workout reminder',
    press: (page: Page) => reminder(page).click(),
    message: 'Unable to update the workout-day reminder right now.',
  },
  {
    change: 'reminder time',
    press: async (page: Page) => {
      await page.getByLabel('Workout reminder time', { exact: true }).fill('06:15');
      await button(page, 'Save workout reminder time').click();
    },
    message: 'Unable to save the workout-day reminder time right now.',
  },
]) {
  test(`a failed read keeps every stored choice when the ${change} changes`, async ({ page }) => {
    await expect(button(page, 'Training weight unit lb')).toHaveAttribute('aria-pressed', 'true');
    await expect(reminder(page)).toHaveAttribute('aria-checked', 'true');
    await failReads(page, true);
    await press(page);
    await expect(page.getByText(message, { exact: true })).toBeVisible();
    await expect(button(page, 'Training weight unit lb')).toHaveAttribute('aria-pressed', 'true');
    await expect(reminder(page)).toHaveAttribute('aria-checked', 'true');
    await expectStoredUnchanged(page);
  });
}

test('defaults are not shown as choices when Settings cannot read them', async ({ page }) => {
  await failReads(page, true);
  await openSettingsScreen(page);
  await expect(
    page.getByText('Unable to load workout defaults right now.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Unable to load notification preferences right now.', { exact: true }),
  ).toBeVisible();
  for (const name of ['Set effort scale OFF', 'Training weight unit kg']) {
    await expect(button(page, name)).toHaveAttribute('aria-pressed', 'false');
    await expect(button(page, name)).toBeDisabled();
  }
  await expect(reminder(page)).toHaveCount(0);
  await expect(page.getByLabel('Workout reminder time', { exact: true })).toHaveCount(0);
  await expectStoredUnchanged(page);
});
