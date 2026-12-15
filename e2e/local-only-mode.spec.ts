import type { ConsoleMessage, Request } from '@playwright/test';
import { expect, test } from './fixtures';
import { openSettingsScreen } from './helpers/commandObservation';

/**
 * Local-only mode (the shipped default; `lib/cloudAccount.ts`).
 *
 * A fresh profile on a build without `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` must
 * boot and open Settings without contacting Supabase and without a console
 * error, and Settings must offer file backup instead of cloud account actions.
 * Playwright gives every test a new browser context, so this is a fresh profile.
 * Service workers are allowed (as for a real visitor): the chromium project's
 * default `block` makes Workbox registration resolve undefined, which the app
 * reports as a console error that no real browser produces.
 */
test.use({ serviceWorkers: 'allow' });

test.describe('Local-only mode', () => {
  test('fresh profile makes no Supabase requests, logs no console errors, and points to file backup', async ({
    page,
  }) => {
    const supabaseRequests: string[] = [];
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('request', (request: Request) => {
      if (/supabase\.(co|in)/i.test(request.url())) supabaseRequests.push(request.url());
    });
    page.on('console', (message: ConsoleMessage) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error: Error) => {
      pageErrors.push(error.message);
    });

    await openSettingsScreen(page);

    const backup = page.getByTestId('settings-local-only-backup');
    await backup.scrollIntoViewIfNeeded();
    await expect(page.getByText('Local-only on this device', { exact: true })).toBeVisible();
    await expect(
      page.getByText('Off in this version. No account is created and no data is uploaded.'),
    ).toBeVisible();
    await expect(page.getByText('File backup', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export data' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Import data' })).toBeVisible();

    // No cloud account surface: no account card, restore, protect, recover or retry.
    await expect(page.getByText('Backup identity', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Backup status and restore', { exact: true })).toHaveCount(0);
    for (const name of [
      'Restore backup',
      'Recover existing backup',
      'Protect backup with email',
      'Check again',
    ]) {
      await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
    }

    // Give any deferred boot work (account bootstrap, backup maintenance) time
    // to fire before asserting the network and console stayed quiet.
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2_000);

    expect(supabaseRequests, 'requests to Supabase').toEqual([]);
    expect(pageErrors, 'uncaught page errors').toEqual([]);
    expect(consoleErrors, 'console errors').toEqual([]);
  });
});

test.describe('Local-only mode — background sync triggers', () => {
  test('a local write, a hidden tab and the sync interval log no console error', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (message: ConsoleMessage) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error: Error) => {
      pageErrors.push(error.message);
    });
    await page.clock.install();

    await page.goto('/');
    await page.waitForFunction(() => document.documentElement.dataset.dbReady === 'true', null, {
      timeout: 30_000,
    });
    // A real local write puts a record in the (local) backup outbox.
    await page.getByRole('tab', { name: 'Tasks', exact: true }).click();
    await page.getByPlaceholder('Add a task...').fill('Local-only outbox probe');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByText('Local-only outbox probe', { exact: true }).first()).toBeVisible();

    // The two background flush triggers: the tab going hidden (web) and the
    // 30 s retry interval. With no remote, neither may attempt a push.
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'hidden',
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.clock.runFor(65_000);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'visible',
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    // Let already-queued async work settle and its console output flush.
    await page.clock.runFor(2_000);
    await page.waitForTimeout(500);

    expect(pageErrors, 'uncaught page errors').toEqual([]);
    expect(consoleErrors, 'console errors').toEqual([]);
  });
});
