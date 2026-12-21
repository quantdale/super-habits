import { expect, test, type Page } from '@playwright/test';
import { defineJourney } from '../helpers/journey';
import { resetAll } from '../helpers/reset';
import { returnToApp } from '../helpers/dbHarness';
import { handleBackupRestRequest } from '../helpers/accountSupabaseMock';
import { fulfillDummySupabaseAuth } from '../helpers/supabaseAuth';

/**
 * J6 — "The cloud backend is unreachable, Settings must say so" (prod-readiness
 * item 4).
 *
 * The audited prod state: on a fresh profile whose Supabase backend is
 * unreachable (paused project), Settings showed the "Remote unavailable" badge
 * while the body still promised "Remote backup is ready when you choose
 * anonymous use or recover an existing account" and "Recover existing backup"
 * (email field + button) stayed enabled against a backend that cannot answer.
 * Nothing pointed at the portable file backup, the path that does work.
 *
 * What this journey pins:
 *   1. with the remote unreachable, the account card says cloud backup is
 *      unavailable, names the portable file backup as the working option, and
 *      the recover action is disabled with a visible reason;
 *   2. the portable export/import controls stay enabled — the degraded mode
 *      must not disable the path it points at;
 *   3. once the remote answers again, the account actions come back enabled and
 *      the failure notice disappears (available behaviour is unchanged).
 *
 * The degraded mode is keyed to the SAME account state that paints the badge
 * (`remote_unavailable`) — this journey intentionally adds no new detection.
 *
 * Environment requirement: the state needs a Supabase boundary to fail against.
 * On the standard hermetic `dist/` build no Supabase request is ever issued,
 * so the steps release as fixme naming the lane; the dedicated
 * `journeys-sync` project runs them for real against `dist-sync/`
 * (dummy-Supabase export, `npm run e2e:sync`).
 */

const SUPABASE_ROUTE = '**/*.supabase.co/**';

let supabaseRequestsSeen = 0;

/** Keep the remote unreachable at the network boundary for every later request. */
async function installUnreachableRemote(page: Page): Promise<void> {
  supabaseRequestsSeen = 0;
  const fail = async (route: import('@playwright/test').Route) => {
    supabaseRequestsSeen += 1;
    // A paused/absent backend: the name never resolves. Same class as the
    // audited prod state, and deterministic (no real host is ever contacted).
    await route.abort('namenotresolved').catch(() => {});
  };
  await page.unroute(SUPABASE_ROUTE).catch(() => {});
  await page
    .context()
    .unroute(SUPABASE_ROUTE)
    .catch(() => {});
  await page.route(SUPABASE_ROUTE, fail);
  // Worker-initiated fetches are not always captured by page.route alone.
  await page.context().route(SUPABASE_ROUTE, fail);
}

/** Remove the failure injector so the backend answers again. */
async function clearUnreachableRemote(page: Page): Promise<void> {
  await page.unroute(SUPABASE_ROUTE).catch(() => {});
  await page
    .context()
    .unroute(SUPABASE_ROUTE)
    .catch(() => {});
}

/**
 * A working remote at the same boundary: dummy anonymous Auth plus an empty
 * backup REST surface. Deliberately a mock rather than pass-through — the lane's
 * pass-through target (`dummy.supabase.co`) may not resolve on every host
 * (docs/testing/known-gaps.md entry 8), which would make the "remote answers
 * again" half flaky for an environment reason instead of proving the product
 * behaviour.
 */
async function installWorkingRemote(page: Page): Promise<void> {
  const handle = async (route: import('@playwright/test').Route) => {
    const url = route.request().url();
    if (url.includes('/auth/v1/')) {
      await fulfillDummySupabaseAuth(route);
      return;
    }
    if (await handleBackupRestRequest(route)) return;
    await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  };
  await page.route(SUPABASE_ROUTE, handle);
  await page.context().route(SUPABASE_ROUTE, handle);
}

/** The account boundary is present only in the dummy-Supabase lane. */
function requireRemoteBoundary(): void {
  test.fixme(
    supabaseRequestsSeen === 0,
    'Needs a Supabase boundary: the standard hermetic dist/ build issues no remote request. Runs in the journeys-sync lane against dist-sync/.',
  );
}

async function dismissStartupRestorePromptIfPresent(page: Page): Promise<void> {
  const dismissButton = page.getByText('Not now', { exact: true });
  if (await dismissButton.isVisible().catch(() => false)) {
    await dismissButton.click();
  }
}

async function openSettings(page: Page): Promise<void> {
  const settingsPanel = page.locator('#sh-section-panel-settings');
  if (new URL(page.url()).hash === '#settings') {
    await expect(settingsPanel).toBeVisible({ timeout: 20_000 });
  } else {
    const openBtn = page.getByRole('button', { name: /^(Open )?settings$/i }).first();
    await expect(openBtn).toBeVisible({ timeout: 20_000 });
    if (!(await settingsPanel.isVisible().catch(() => false))) {
      await openBtn.click();
    }
    await expect(settingsPanel).toBeVisible({ timeout: 15_000 });
  }
  await expect(page.getByText('Backup identity', { exact: true })).toBeVisible({ timeout: 15_000 });
  await dismissStartupRestorePromptIfPresent(page);
}

defineJourney({
  persona: 'P7 — Sam, the returning user on a broken cloud',
  goal: 'Settings degraded mode: say cloud backup is unavailable, point at portable backup, disable account actions with a reason, and restore them when the remote answers',
  tags: ['@p7', '@sync', '@p0'],
  risks: [
    'R12 — a degraded remote must not promise a working cloud backup',
    'R12 — a degraded remote must not leave recovery/sign-in enabled against an unreachable backend',
    'R12 — the portable (file) backup path must keep working and be named',
  ],
  steps: [
    {
      name: 'unreachable remote: the account card says so, points at portable backup, and disables recover',
      run: async ({ page }) => {
        await installUnreachableRemote(page);
        await resetAll(page);
        await returnToApp(page);
        requireRemoteBoundary();

        await openSettings(page);

        // (a) the badge and the body agree, and the body says it plainly.
        await expect(page.getByText('Remote unavailable', { exact: true })).toBeVisible({
          timeout: 20_000,
        });
        await expect(page.getByText(/Cloud backup is unavailable right now/i)).toBeVisible();
        await expect(page.getByText(/ready when you choose/i)).toHaveCount(0);

        // (c) recover/sign-in must not be offered against an unreachable backend,
        // and the reason must be visible next to it.
        const recover = page.getByRole('button', { name: 'Recover existing backup', exact: true });
        await recover.scrollIntoViewIfNeeded();
        await expect(recover).toBeDisabled();
        await expect(
          page.getByText(/Account actions are disabled while cloud backup is unavailable/i),
        ).toBeVisible();

        // (b) the portable file backup is named as the working option.
        await expect(
          page.getByText(/Portable file backup still works.*Export data in Portable data/i),
        ).toBeVisible();

        // ...and the path it points at is genuinely usable: the degraded mode
        // must not disable the portable section.
        await expect(page.getByRole('button', { name: 'Export data', exact: true })).toBeEnabled({
          timeout: 15_000,
        });
      },
    },
    {
      name: 'remote answers again: the failure notice clears and account actions come back',
      run: async ({ page }) => {
        requireRemoteBoundary();
        await clearUnreachableRemote(page);
        await installWorkingRemote(page);
        await page.reload();
        await page.waitForLoadState('load');
        await openSettings(page);

        // Available behaviour is unchanged: no degraded notice, the account
        // card shows a real available state (not merely the absence of the
        // failure pill), and the action that was disabled works again.
        await expect(page.getByText('Remote unavailable', { exact: true })).toHaveCount(0);
        await expect(page.getByText(/Cloud backup is unavailable right now/i)).toHaveCount(0);
        await expect(page.getByText('Anonymous / unprotected', { exact: true })).toBeVisible({
          timeout: 20_000,
        });
        const recover = page.getByRole('button', { name: 'Recover existing backup', exact: true });
        await recover.scrollIntoViewIfNeeded();
        await expect(recover).toBeEnabled();
      },
    },
  ],
});
