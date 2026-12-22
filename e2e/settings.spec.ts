import { expect, test } from './fixtures';
import { clearDatabase } from './helpers/db';
import { queryRows } from './helpers/dbHarness';
import { goToTab, openNewTodoModal, submitTodoModal } from './helpers/navigation';
import { openSettingsScreen } from './helpers/commandObservation';

async function dismissStartupRestorePromptIfPresent(page: import('@playwright/test').Page) {
  const dismissButton = page.getByText('Not now', { exact: true });
  if (await dismissButton.isVisible().catch(() => false)) {
    await dismissButton.click();
  }
}

test.describe('Settings backup restore', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('load');
    await clearDatabase(page);
  });

  // Shipped builds are local-only (`lib/cloudAccount.ts`): the hermetic E2E
  // export sets no EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED, so Settings shows the
  // file-backup section instead of the cloud backup/restore card. The cloud
  // card's remote states run in the journeys-sync lane (dist-sync/ opts in).
  test('shows the local-only backup section on an empty device', async ({ page }) => {
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);

    await page.getByTestId('settings-local-only-backup').scrollIntoViewIfNeeded();
    await expect(page.getByText('Local-only on this device', { exact: true })).toBeVisible();
    await expect(page.getByText('Cloud backup', { exact: true })).toBeVisible();
    await expect(
      page.getByText('Off in this version. No account is created and no data is uploaded.'),
    ).toBeVisible();
    await expect(page.getByText('Backup status and restore', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Backup identity', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Restore backup', exact: true })).toHaveCount(0);
  });

  test('keeps file backup as the backup path after local data exists', async ({ page }) => {
    await goToTab(page, 'todos');
    await openNewTodoModal(page);
    await page.getByPlaceholder(/Add a task/i).fill('Local todo');
    await submitTodoModal(page, { waitForClose: true });

    await openSettingsScreen(page);

    await page.getByTestId('settings-local-only-backup').scrollIntoViewIfNeeded();
    await expect(page.getByText('Local-only on this device', { exact: true })).toBeVisible();
    await expect(
      page.getByText('Save a copy, or restore one on an empty device.', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText('No export recorded on this device yet.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export data' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Restore backup', exact: true })).toHaveCount(0);

    // Row oracle: the local row really exists.
    const rows = await queryRows(
      page,
      `SELECT COUNT(*) AS count FROM todos WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([{ count: 1 }]);
  });

  test('saved focus and nutrition defaults reach Today before Settings closes', async ({
    page,
  }) => {
    // Today offers its focus shortcut once there is something to work on.
    await goToTab(page, 'todos');
    await openNewTodoModal(page);
    await page.getByPlaceholder(/Add a task/i).fill('Local todo');
    await submitTodoModal(page, { waitForClose: true });
    await goToTab(page, 'overview');
    const today = page.locator('#sh-section-panel-overview');
    await today.getByLabel('Toggle daily energy and 7-day rhythm', { exact: true }).click();
    await page.getByRole('button', { name: 'Open settings', exact: true }).click();
    await page.getByRole('textbox', { name: 'Focus minutes', exact: true }).fill('35');
    await page.getByRole('button', { name: 'Save timer defaults' }).click();
    await page.getByRole('textbox', { name: 'Calories (kcal)', exact: true }).fill('2400');
    await page.getByRole('button', { name: 'Save nutrition defaults' }).click();

    // Read the studio under the dialog: closing also refreshes, which would hide a late update.
    await expect(today).toContainText('Start 35m Focus');
    await expect(today).toContainText('of 2400');

    await page.getByRole('button', { name: 'Close settings', exact: true }).click();
    await expect(page.locator('#sh-section-panel-settings')).toHaveCount(0);
    expect(await today.innerText()).toMatch(/Start 35m Focus[\s\S]*of 2400/);

    // The button starts what it advertises, not a fixed 25 minutes.
    await today.getByRole('button', { name: 'Start 35m Focus', exact: true }).click();
    const focus = page.locator('#sh-section-panel-pomodoro');
    await expect(focus.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
    await expect(focus.getByText(/^3[45]:\d\d$/).first()).toBeVisible();
  });
});
