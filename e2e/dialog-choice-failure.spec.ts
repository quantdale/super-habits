import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clearDatabase } from './helpers/db';
import { runSql } from './helpers/dbHarness';
import { goToTab } from './helpers/navigation';

/**
 * The monument and seed dialogs cover the error toast, so a choice that could not be saved
 * must be reported inside the dialog. The stored choices are read before each save; here
 * that read fails inside the real SQLite worker while the switch is on.
 */
async function installReadFailure(page: Page) {
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: never[]) {
      const data = (message as { data?: { bindParams?: object; nativeStatementId?: number } })
        ?.data;
      const params = Object.values(data?.bindParams ?? {});
      const reads = params.length === 1 && params[0] === 'conservatory.prefs.v1';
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

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });

const CASES = [
  {
    dialogName: 'Today’s monument',
    error: /^Could not switch monument\. ./,
    tab: 'habits',
    seed: async () => undefined,
    open: (page: Page) => button(page, /View today.s monument in 3D/).click(),
    choose: (page: Page) => button(page, /^Switch monument to .*Day 24/).click(),
    chosen: (page: Page) => button(page, /^Switch monument to .*Day 24/),
    close: 'Close today’s monument',
  },
  {
    dialogName: 'Conservatory',
    error: /^Could not save seed choice\. ./,
    tab: 'todos',
    // Choosing a seed opens up once all 24 species have been grown.
    seed: (page: Page) =>
      runSql(
        page,
        `WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < 479)
         INSERT INTO todos (id, title, completed, completed_at, created_at, updated_at)
         SELECT 'todo_' || i, 'Old', 1, '2026-01-01T00:00:00.000Z',
                '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z' FROM n`,
      ),
    open: (page: Page) => button(page, /Choose (your )?next seed$/).click(),
    choose: async (page: Page) => {
      await button(page, 'Expand Choose Next Seed drawer').click();
      await button(page, /^Plant .*Baobab/).click();
    },
    chosen: null,
    close: 'Close conservatory',
  },
] as const;

for (const theme of ['light', 'dark'] as const) {
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 390, height: 844 },
  ]) {
    for (const current of CASES) {
      test(`${current.dialogName} shows a choice that was not saved (${theme}, ${viewport.width}px)`, async ({
        page,
      }, testInfo) => {
        await page.setViewportSize(viewport);
        await page.clock.install({ time: new Date(2026, 11, 24, 12) });
        await page.addInitScript(
          (world) => localStorage.setItem('superhabits.v3.worldTheme', world),
          theme === 'dark' ? 'obsidian' : 'atelier',
        );
        await installReadFailure(page);
        await goToTab(page, current.tab);
        await clearDatabase(page);
        await current.seed(page);
        await goToTab(page, current.tab);

        await current.open(page);
        const dialog = page.getByRole('dialog', { name: current.dialogName });
        const alert = dialog.getByRole('alert').filter({ hasText: current.error });
        await expect(dialog).toBeVisible();
        await expect(dialog.getByRole('alert')).toHaveCount(0);

        await failReads(page, true);
        await current.choose(page);
        await expect(alert).toBeVisible();
        await expect(alert).toBeInViewport({ ratio: 1 });
        await expect(alert).toHaveAttribute('aria-live', 'assertive');
        // One message, not a second one hidden behind the dialog.
        await expect(page.getByText(current.error)).toHaveCount(1);
        await testInfo.attach('dialog-error', {
          body: await page.screenshot({
            path: testInfo.outputPath(`${current.tab}-${theme}-${viewport.width}.png`),
          }),
          contentType: 'image/png',
        });

        // Closing forgets it.
        await dialog.getByRole('button', { name: current.close }).click();
        await expect(dialog).toHaveCount(0);
        await current.open(page);
        await expect(dialog).toBeVisible();
        await expect(dialog.getByRole('alert')).toHaveCount(0);

        // So does the next choice that is saved.
        await current.choose(page);
        await expect(alert).toBeVisible();
        await failReads(page, false);
        await current.choose(page);
        await expect(dialog.getByRole('alert')).toHaveCount(0);
        if (current.chosen) {
          await expect(current.chosen(page)).toHaveAttribute('aria-pressed', 'true');
        } else {
          await expect(dialog.getByText(/Baobab/).first()).toBeVisible();
        }
      });
    }
  }
}
