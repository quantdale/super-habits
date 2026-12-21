import { type Page, test, expect } from './fixtures';
import { clickCaloriesAddEntry, fillCaloriesMacros } from './helpers/forms';
import { goToTab } from './helpers/navigation';

/**
 * PWA update-lifecycle specs (audit AREA 9): connectivity indicator,
 * waiting-worker banner semantics, the gated single-reload apply flow, and
 * ignored-update resurfacing. Runs in the dedicated `pwa` project with real
 * service workers enabled (`serviceWorkers: 'allow'`) against dist/ served by
 * scripts/serve-e2e.js, which neutralizes the localhost dev bypass so the
 * real fetch handler executes.
 *
 * Update detection strategy: Playwright cannot intercept service-worker
 * script fetches with page.route, so specs flip a marker on the E2E server
 * (POST /__e2e__/sw-variant/<marker>) that changes the served /sw.js bytes,
 * then force detection with registration.update(). register() on every page
 * load re-checks the same bytes, so reloads are deterministic too: variant
 * bytes vs an installed original worker produce a waiting worker; identical
 * bytes after apply produce steady state.
 *
 * Cross-tab note: the app holds one OPFS SQLite lock per context, so a second
 * app tab lands on the "Unable to start" card — but registerServiceWorker()
 * runs BEFORE database init (AppProviders), so that tab still exercises the
 * real gated update module. It is used as the bystander that must never
 * auto-reload.
 */

test.use({ serviceWorkers: 'allow' });

const LOAD_COUNTER_KEY = '__pwa_e2e_loads';
const OFFLINE_PILL_TEXT = 'Offline — changes stay on this device';

/** Count of document loads in this tab; sessionStorage survives reloads. */
async function getLoadCount(page: Page): Promise<number> {
  return page.evaluate((key) => Number(sessionStorage.getItem(key) ?? '0'), LOAD_COUNTER_KEY);
}

function installLoadCounter(page: Page): Promise<unknown> {
  return page.addInitScript((key) => {
    const current = Number(sessionStorage.getItem(key) ?? '0');
    sessionStorage.setItem(key, String(current + 1));
  }, LOAD_COUNTER_KEY);
}

async function waitForControlled(page: Page, timeout = 15_000): Promise<void> {
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {
    timeout,
  });
}

async function waitForDbReady(page: Page, timeout = 30_000): Promise<void> {
  await page.waitForFunction(() => document.documentElement.dataset.dbReady === 'true', null, {
    timeout,
  });
}

async function waitForShell(page: Page, timeout = 30_000): Promise<void> {
  await page.getByRole('tab', { name: 'Today', exact: true }).first().waitFor({ timeout });
}

/** Change the served /sw.js bytes via the E2E server's variant endpoint. */
async function setSwVariant(page: Page, marker: string): Promise<void> {
  const response = await page.request.post(`/__e2e__/sw-variant/${marker}`);
  if (!response.ok()) {
    throw new Error(`failed to set sw variant (${response.status()}): ${marker}`);
  }
}

/** Force a service-worker update check against the (possibly varied) /sw.js. */
async function triggerUpdateCheck(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) throw new Error('no service worker registration');
    await registration.update();
  });
}

/**
 * NetInfo's web implementation listens on navigator.connection 'change' when
 * the Network Information API exists (Chromium), and CDP offline emulation
 * does not fire that event. Nudge it so the listener recomputes from
 * navigator.onLine; harmless when only window online/offline listeners exist.
 */
async function nudgeConnectivityListeners(page: Page): Promise<void> {
  await page.evaluate(() => {
    const connection = (navigator as { connection?: EventTarget }).connection;
    connection?.dispatchEvent(new Event('change'));
  });
}

test.describe('PWA update lifecycle', () => {
  test('offline indicator appears when offline and clears when back online', async ({ page }) => {
    await installLoadCounter(page);
    await page.goto('/');
    await waitForShell(page);

    const pill = page.getByText(OFFLINE_PILL_TEXT);
    await expect(pill).toHaveCount(0);

    await page.context().setOffline(true);
    await nudgeConnectivityListeners(page);
    await expect(pill).toBeVisible();

    await page.context().setOffline(false);
    await nudgeConnectivityListeners(page);
    await expect(pill).toBeHidden();
  });

  test('installation rejects a script URL that falls through to the HTML shell', async ({
    page,
    context,
  }) => {
    // A missing asset can receive a 200 HTML response from the SPA rewrite.
    let servedHtmlFallback = false;
    await context.route(/\/_expo\/static\/js\/web\/entry-[^/]+\.js$/, (route) => {
      servedHtmlFallback = true;
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><title>App shell</title>',
      });
    });
    await page.goto('/privacy.html');
    const installedState = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.register('/sw.js');
      const worker = registration.installing ?? registration.active;
      if (!worker) return 'redundant';
      return new Promise<ServiceWorkerState>((resolve) => {
        const onStateChange = () => {
          if (worker.state !== 'redundant' && worker.state !== 'activated') return;
          worker.removeEventListener('statechange', onStateChange);
          resolve(worker.state);
        };
        worker.addEventListener('statechange', onStateChange);
        onStateChange();
      });
    });
    expect(servedHtmlFallback).toBe(true);
    expect(installedState).toBe('redundant');
  });

  test('the installed shell opens its database on the first offline launch', async ({
    page,
    context,
  }) => {
    // Install from a static same-origin page so an online app boot cannot
    // warm the SQLite worker and WASM in the browser cache before the test.
    await page.goto('/privacy.html');
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js').then(() => undefined));
    await waitForControlled(page);

    // A dedicated worker can use its own network stack. Block actual server
    // requests as well, while leaving Cache Storage responses untouched.
    await context.route('**/*', (route) => route.abort('internetdisconnected'));
    await context.setOffline(true);
    try {
      await page.goto('/');
      await waitForDbReady(page);
      await waitForShell(page);
    } finally {
      await context.setOffline(false);
    }
  });

  test('an offline launch through a fresh root query uses the cached shell', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await waitForControlled(page);
    await waitForDbReady(page);

    await context.setOffline(true);
    try {
      await page.goto('/?source=offline-launch');
      await waitForDbReady(page);
      await waitForShell(page);
      expect(new URL(page.url()).search).toBe('?source=offline-launch');
    } finally {
      await context.setOffline(false);
    }
  });

  test('first visit claims control without reloading or showing the banner', async ({ page }) => {
    // Audit AREA 9 F1 regression: clients.claim() on first visit dispatches
    // controllerchange; the app must neither reload nor show the banner.
    await installLoadCounter(page);
    await page.goto('/');
    await waitForControlled(page);
    // Give the claim-driven controllerchange a beat to (wrongly) fire.
    await page.waitForTimeout(1_500);

    await expect(page.getByText('Update available', { exact: true })).toHaveCount(0);
    expect(await getLoadCount(page)).toBe(1);
  });

  test('apply-update activates with exactly one reload; bystander tabs never reload', async ({
    page,
  }) => {
    await installLoadCounter(page);
    await page.goto('/');
    await waitForControlled(page);
    await waitForDbReady(page);

    await setSwVariant(page, 'apply-once');
    await triggerUpdateCheck(page);
    await page.getByText('Update available', { exact: true }).waitFor({ timeout: 20_000 });

    // Bystander app tab: shares the context and SW registration. It cannot
    // open the OPFS database (page1 holds the lock) but still runs the real
    // gated update module, which is exactly what must not self-reload.
    const bystander = await page.context().newPage();
    await installLoadCounter(bystander);
    await bystander.goto('/');
    await bystander.waitForTimeout(1_000);
    const bystanderLoadsBefore = await getLoadCount(bystander);

    // Arm the load listener before the worker-driven reload. Polling
    // sessionStorage while the old execution context is being torn down can
    // otherwise fail with "Execution context was destroyed".
    const reloadPromise = page.waitForEvent('load', { timeout: 20_000 });
    await page.getByRole('button', { name: 'Apply app update' }).click();
    await reloadPromise;

    // Loads: initial (1) + apply reload (2).
    await expect.poll(() => getLoadCount(page), { timeout: 20_000 }).toBe(2);
    // AT MOST once: no further reload may follow.
    await page.waitForTimeout(2_000);
    expect(await getLoadCount(page)).toBe(2);

    // Steady state: shell is healthy, variant worker active, nothing waiting.
    await waitForShell(page);
    await expect(page.getByText('Update available', { exact: true })).toHaveCount(0);

    // The bystander tab must have kept running without interruption.
    expect(await getLoadCount(bystander)).toBe(bystanderLoadsBefore);
  });

  test('dismissed update resurfaces on the next visit', async ({ page }) => {
    await installLoadCounter(page);
    await page.goto('/');
    await waitForControlled(page);
    await waitForDbReady(page);

    await setSwVariant(page, 'resurface');
    await triggerUpdateCheck(page);
    const banner = page.getByText('Update available', { exact: true });
    await banner.waitFor({ timeout: 20_000 });

    await page.getByRole('button', { name: 'Dismiss update banner' }).click();
    await expect(banner).toHaveCount(0);

    // Next visit: the waiting worker is still there; the banner returns.
    await page.reload();
    await page.getByText('Update available', { exact: true }).waitFor({ timeout: 20_000 });
  });

  test('reload during registration never surfaces an unhandled rejection (WM2.4)', async ({
    page,
  }) => {
    // WM2.4 regression gate: when a reload lands while register() is in
    // flight, navigator.serviceWorker.register() can resolve undefined and
    // workbox's internal registration.waiting access rejects. The app's
    // registration boundary must swallow it (log + retry next load), never
    // surface it as an unhandled page error.
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(String(error?.message ?? error)));

    // Reload as early as possible, twice, to maximize the chance of landing
    // inside the register() window on both cold and controlled loads.
    await page.goto('/');
    await page.reload({ waitUntil: 'commit' });
    await page.reload({ waitUntil: 'commit' });
    await waitForShell(page);
    await waitForControlled(page);
    await waitForDbReady(page);

    const waitingCrash = pageErrors.find((message) => message.includes("reading 'waiting'"));
    expect(
      waitingCrash,
      `unhandled SW registration crash: ${pageErrors.join(' | ')}`,
    ).toBeUndefined();
  });
});

/**
 * Hold the next SQLite `COMMIT` on the page's main thread (no product hook).
 *
 * expo-sqlite web runs `withTransactionAsync` as `exec('BEGIN')` … `exec('COMMIT')`
 * messages to its dedicated worker. Once a test arms `__pwaHoldCommitMs`, the
 * first `COMMIT` is delivered that many ms late, which reproduces a save whose
 * commit is still pending when the user presses Refresh. `__pwaCommitHeld` and
 * `__pwaCommitReleased` let the test sequence against the held write.
 */
function installCommitHold(page: Page): Promise<unknown> {
  return page.addInitScript(() => {
    type HoldWindow = Window & {
      __pwaHoldCommitMs?: number;
      __pwaCommitHeld?: boolean;
      __pwaCommitReleased?: boolean;
    };
    type LoosePostMessage = (this: Worker, message: unknown, options?: unknown) => void;
    const holdWindow = window as HoldWindow;
    const proto = window.Worker.prototype as unknown as { postMessage: LoosePostMessage };
    const originalPostMessage = proto.postMessage;
    proto.postMessage = function (message: unknown, options?: unknown): void {
      const msg = message as { type?: string; data?: { source?: unknown } } | undefined;
      const holdMs = holdWindow.__pwaHoldCommitMs ?? 0;
      const isCommit =
        msg?.type === 'exec' &&
        typeof msg.data?.source === 'string' &&
        msg.data.source.trim().toUpperCase() === 'COMMIT';
      if (isCommit && holdMs > 0) {
        holdWindow.__pwaHoldCommitMs = 0;
        holdWindow.__pwaCommitHeld = true;
        setTimeout(() => {
          originalPostMessage.call(this, message, options);
          holdWindow.__pwaCommitReleased = true;
        }, holdMs);
        return;
      }
      originalPostMessage.call(this, message, options);
    };
  });
}

async function armCommitHold(page: Page, holdMs: number): Promise<void> {
  await page.evaluate((ms) => {
    (window as Window & { __pwaHoldCommitMs?: number }).__pwaHoldCommitMs = ms;
  }, holdMs);
}

async function waitForCommitHeld(page: Page): Promise<void> {
  await page.waitForFunction(
    () => (window as Window & { __pwaCommitHeld?: boolean }).__pwaCommitHeld === true,
    null,
    { timeout: 15_000 },
  );
}

/** Open Calories on a controlled page with a waiting update and the banner up. */
async function openCaloriesWithPendingUpdate(page: Page, marker: string): Promise<void> {
  await page.goto('/');
  await waitForControlled(page);
  await waitForDbReady(page);
  await goToTab(page, 'calories');
  await setSwVariant(page, marker);
  await triggerUpdateCheck(page);
  await page.getByText('Update available', { exact: true }).waitFor({ timeout: 20_000 });
}

test.describe('PWA update never loses local work', () => {
  test('applying an update waits for a pending save to commit before reloading', async ({
    page,
  }) => {
    await installLoadCounter(page);
    await installCommitHold(page);
    await openCaloriesWithPendingUpdate(page, 'save-before-reload');
    const loadsBefore = await getLoadCount(page);

    await fillCaloriesMacros(page, 'Update-safe meal', '10', '0', '0', '0');
    await armCommitHold(page, 2_500);
    await clickCaloriesAddEntry(page);
    await waitForCommitHeld(page);

    const reloadPromise = page.waitForEvent('load', { timeout: 30_000 });
    // V2ModalDialog stays open while the held commit is in flight and mounts via
    // RN-Web's Modal portal above UpdateAvailableBanner; dispatch click directly
    // on the banner control to exercise the pending-write flush gate during the
    // active commit window.
    await page.getByRole('button', { name: 'Apply app update' }).dispatchEvent('click');
    await reloadPromise;
    await expect.poll(() => getLoadCount(page), { timeout: 20_000 }).toBe(loadsBefore + 1);

    // The save that was mid-commit when Refresh was pressed must have landed.
    await goToTab(page, 'calories');
    await expect(page.getByText('Update-safe meal', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
  });

  test('a save that outlasts the flush timeout keeps the page and offers a retry', async ({
    page,
  }) => {
    await installLoadCounter(page);
    await installCommitHold(page);
    await openCaloriesWithPendingUpdate(page, 'flush-timeout');
    const loadsBefore = await getLoadCount(page);

    await fillCaloriesMacros(page, 'Slow commit meal', '10', '0', '0', '0');
    await armCommitHold(page, 12_000);
    await clickCaloriesAddEntry(page);
    await waitForCommitHeld(page);

    await page.getByRole('button', { name: 'Apply app update' }).dispatchEvent('click');
    // No silent reload: the banner stays and offers a retry.
    const retry = page.getByRole('button', { name: 'Retry app update' });
    await expect(retry).toBeVisible({ timeout: 15_000 });
    expect(await getLoadCount(page)).toBe(loadsBefore);

    // Once the write commits, the retry applies the update with one reload.
    await page.waitForFunction(
      () => (window as Window & { __pwaCommitReleased?: boolean }).__pwaCommitReleased === true,
      null,
      { timeout: 20_000 },
    );
    await expect(page.getByText('Slow commit meal', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
    const reloadPromise = page.waitForEvent('load', { timeout: 30_000 });
    await retry.click();
    await reloadPromise;
    await expect.poll(() => getLoadCount(page), { timeout: 20_000 }).toBe(loadsBefore + 1);

    await goToTab(page, 'calories');
    await expect(page.getByText('Slow commit meal', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
  });

  test('an unsaved Calories draft asks before an update discards it', async ({ page }) => {
    await installLoadCounter(page);
    await openCaloriesWithPendingUpdate(page, 'draft-confirm');
    const loadsBefore = await getLoadCount(page);

    // Open V2 FlavorKitchenScreen's "Plate a Dish" modal and enter an unsaved draft.
    await page
      .locator('#sh-section-panel-calories')
      .getByRole('button', { name: 'Plate Meal', exact: true })
      .first()
      .click();
    const mealNameInput = page.getByRole('textbox', { name: 'Meal name', exact: true });
    await expect(mealNameInput).toBeVisible({ timeout: 15_000 });
    await mealNameInput.fill('Half-typed lunch');

    // Cancel keeps the page, the draft and the banner.
    await page.getByRole('button', { name: 'Apply app update' }).dispatchEvent('click');
    const dialog = page.getByRole('dialog', { name: 'Discard unsaved changes?' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('unsaved');
    await dialog.getByRole('button', { name: 'Keep editing' }).click();
    await expect(dialog).toHaveCount(0);
    await page.waitForTimeout(1_000);
    expect(await getLoadCount(page)).toBe(loadsBefore);
    await expect(mealNameInput).toHaveValue('Half-typed lunch');
    await expect(page.getByRole('button', { name: 'Apply app update' })).toBeVisible();

    // Confirming applies the update with exactly one reload. Playwright
    // dismisses a beforeunload prompt by default, so a leaked unload guard
    // would block this reload and fail the test.
    const reloadPromise = page.waitForEvent('load', { timeout: 30_000 });
    await page.getByRole('button', { name: 'Apply app update' }).dispatchEvent('click');
    await page
      .getByRole('dialog', { name: 'Discard unsaved changes?' })
      .getByRole('button', { name: 'Update anyway' })
      .click();
    await reloadPromise;
    await expect.poll(() => getLoadCount(page), { timeout: 20_000 }).toBe(loadsBefore + 1);
    await page.waitForTimeout(1_500);
    expect(await getLoadCount(page)).toBe(loadsBefore + 1);
  });

  test('a clean Calories form applies the update without asking', async ({ page }) => {
    await installLoadCounter(page);
    await openCaloriesWithPendingUpdate(page, 'clean-form');
    const loadsBefore = await getLoadCount(page);

    const reloadPromise = page.waitForEvent('load', { timeout: 30_000 });
    // V2ModalDialog stays open while the held commit is in flight and mounts via
    // RN-Web's Modal portal above UpdateAvailableBanner; dispatch click directly
    // on the banner control to exercise the pending-write flush gate during the
    // active commit window.
    await page.getByRole('button', { name: 'Apply app update' }).dispatchEvent('click');
    await reloadPromise;
    await expect.poll(() => getLoadCount(page), { timeout: 20_000 }).toBe(loadsBefore + 1);
  });
});
