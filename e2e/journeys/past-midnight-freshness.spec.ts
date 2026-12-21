import { expect, test, type BrowserContext, type Page } from '../fixtures';
import { advanceToNextDay, installClock, pageLocalNow } from '../helpers/clock';
import { installDbHarness } from '../helpers/dbHarness';
import { clickCaloriesAddEntry, fillCaloriesMacros } from '../helpers/forms';
import { expectRows, switchSection } from '../helpers/oracles';
import { seedFixture } from '../helpers/seed';

/**
 * J2b — "Past midnight", presentation half (decided contract D9b). Priority
 * P1, tag @p0.
 *
 * FIXED CONTRACT GAP **CG-1** (closed by `fix-day-rollover-refresh`): a
 * provider-level day-key watcher now bumps the refresh generation when the
 * local calendar day changes. Active sections refresh immediately, and
 * inactive mounted sections refresh when activated through the existing
 * `useActiveForegroundRefresh` path.
 *
 * Wiring mirrors J2a (hand-rolled shared context): the harness
 * `defineJourney()` cannot express a non-UTC `timezoneId`, so the context is
 * created here with `Asia/Manila`. See J2a's file header for the empirically
 * verified non-UTC timezone mechanism.
 */
process.env.TZ = 'Asia/Manila';

const JOURNEY_TZ = 'Asia/Manila';

/** Manila 2026-08-03 23:55 == 2026-08-03T15:55Z (Asia/Manila is UTC+8, no DST). */
const START_EPOCH = Date.UTC(2026, 7, 3, 15, 55, 0, 0);

/** The SMALL fixture's single habit (fixture builder names habit i=0 "Habit 1 — ☕"). */
const HABIT_NAME = 'Habit 1 — ☕';

/** Details-button label for the seeded habit's today count. */
const detailsLabel = (count: number) =>
  new RegExp(`^Open ${HABIT_NAME} details\\. ${count} of 1\\b`);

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

type DiagnosticEvent = {
  type: 'console' | 'pageerror' | 'response' | 'requestfailed';
  message?: string;
  url?: string;
  method?: string;
  status?: number;
};

const MAX_DIAGNOSTIC_EVENTS = 80;

test.describe
  .serial('P1 — Maya, the Daily Driver — J2b past-midnight freshness: no mounted surface labels a stale day "Today" (CG-1 — fix-day-rollover-refresh) @p0', () => {
  let context: BrowserContext;
  let page: Page;
  const diagnosticEvents: DiagnosticEvent[] = [];

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ timezoneId: JOURNEY_TZ });
    page = await context.newPage();
    page.on('console', (message) => {
      if (message.type() !== 'error' && message.type() !== 'warning') return;
      if (diagnosticEvents.length < MAX_DIAGNOSTIC_EVENTS) {
        diagnosticEvents.push({
          type: 'console',
          message: `[${message.type()}] ${message.text()}`,
        });
      }
    });
    page.on('pageerror', (error) => {
      if (diagnosticEvents.length < MAX_DIAGNOSTIC_EVENTS) {
        diagnosticEvents.push({ type: 'pageerror', message: error.stack ?? error.message });
      }
    });
    page.on('response', (response) => {
      if (response.status() < 400) return;
      if (diagnosticEvents.length < MAX_DIAGNOSTIC_EVENTS) {
        diagnosticEvents.push({
          type: 'response',
          url: response.url(),
          method: response.request().method(),
          status: response.status(),
        });
      }
    });
    page.on('requestfailed', (request) => {
      if (diagnosticEvents.length < MAX_DIAGNOSTIC_EVENTS) {
        diagnosticEvents.push({
          type: 'requestfailed',
          url: request.url(),
          method: request.method(),
          message: request.failure()?.errorText ?? 'request failed',
        });
      }
    });
    await installDbHarness(page);
    // Install the fake clock BEFORE the first render.
    await installClock(page, new Date(START_EPOCH));
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    void browserName;
    if (testInfo.status === testInfo.expectedStatus || !page) return;
    const browser = await page
      .evaluate(() => ({
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown',
        userAgent: navigator.userAgent,
      }))
      .catch(() => ({ timezone: process.env.TZ ?? 'unknown', userAgent: 'unavailable' }));
    try {
      await testInfo.attach('qa-diagnostics.json', {
        body: JSON.stringify(
          {
            schemaVersion: 1,
            capturedAt: new Date().toISOString(),
            test: {
              id: testInfo.testId,
              title: testInfo.titlePath.join(' › '),
              project: testInfo.project.name,
              status: testInfo.status,
              expectedStatus: testInfo.expectedStatus,
              retry: testInfo.retry,
            },
            environment: {
              ci: process.env.CI === 'true',
              baseUrl: testInfo.project.use.baseURL ?? null,
              timezone: browser.timezone,
              viewport: page.viewportSize(),
              userAgent: browser.userAgent,
            },
            events: diagnosticEvents,
          },
          null,
          2,
        ),
        contentType: 'application/json',
      });
    } catch {
      // Preserve the original test failure if the browser already closed.
    }
    try {
      await testInfo.attach('qa-failure-screenshot.png', {
        body: await page.screenshot({ animations: 'disabled' }),
        contentType: 'image/png',
      });
    } catch {
      // Playwright's built-in screenshot/trace policy remains the fallback.
    }
  });

  test.afterAll(async () => {
    await context?.close().catch(() => {});
  });

  test('1. mount Habits + Calories and log the boundary day on both surfaces @p0', async () => {
    await seedFixture(page, 'SMALL');

    // Habits: tick the seeded habit once → "1 of 1" (boundary day).
    await switchSection(page, 'habits');
    const habitsPanel = page.locator('#sh-section-panel-habits');
    const detailsBtn = habitsPanel.getByRole('button', { name: detailsLabel(0) }).first();
    await expect(detailsBtn).toBeVisible({ timeout: 15_000 });
    await detailsBtn
      .locator('..')
      .getByRole('button', { name: 'Check In Today', exact: true })
      .click();
    await expect(habitsPanel.getByRole('button', { name: detailsLabel(1) }).first()).toBeVisible({
      timeout: 15_000,
    });
    await dismissMilestoneIfOpen(page);

    // Calories: log a 410-kcal meal on the boundary day
    // (30 g protein ×4 + 50 g carbs ×4 + 10 g fat ×9 = 410 kcal).
    await switchSection(page, 'calories');
    await fillCaloriesMacros(page, 'Oatmeal', '30', '50', '10', '0');
    await clickCaloriesAddEntry(page);
    // V2 LivingCulinaryTable hero: logged kcal / goal kcal (2,000 kcal goal, 410 logged).
    const caloriesPanel = page.locator('#sh-section-panel-calories');
    await expect(caloriesPanel.getByText('410 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });

    // Both sections have been visited; Calories is the active one.
  });

  test('2. advance past midnight while both sections are mounted @p0', async () => {
    await advanceToNextDay(page);
    const localNow = await pageLocalNow(page);
    expect(localNow).toMatch(/^2026-08-04/);
  });

  test('3. the ACTIVE mounted section presents the new day, not a stale "Today" @p0', async () => {
    // Decided contract (D9b): Calories is still the active section,
    // so a midnight tick must refresh its day-scoped data. Nothing has been
    // logged on the NEW day yet, so the hero must read 0 / 2,000 kcal and
    // must NOT still show yesterday's 410 / 2,000 kcal.
    const caloriesPanel = page.locator('#sh-section-panel-calories');
    await expect(caloriesPanel.getByText('0 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(caloriesPanel.getByText('410 / 2,000 kcal')).toHaveCount(0);
  });

  test('4. an INACTIVE mounted section refreshes on activation instead of rendering held values @p0', async () => {
    // Decided contract (D9b): Habits was visited before midnight and inactive
    // during the rollover. On activation it must surface the new day rather than
    // the held "1 of 1" from the boundary day. The row oracle confirms the
    // database agrees: there is no completion for 2026-08-04 yet, so the fresh
    // truth is "0 of 1"; the only completion row is the boundary-day one.
    await switchSection(page, 'habits');
    const habitsPanel = page.locator('#sh-section-panel-habits');
    const detailsBtn = habitsPanel.getByRole('button', { name: detailsLabel(0) }).first();
    await expect(detailsBtn).toBeVisible({ timeout: 15_000 });
    await expect(
      detailsBtn.locator('..').getByRole('button', { name: 'Check In Today', exact: true }),
    ).toBeVisible();
    await expectRows(
      page,
      'SELECT date_key, count FROM habit_completions ORDER BY date_key',
      (rows) => {
        expect(rows).toEqual([{ date_key: '2026-08-03', count: 1 }]);
      },
    );
  });
});
