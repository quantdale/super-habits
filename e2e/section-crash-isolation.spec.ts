import { test, expect } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { seedSql } from './helpers/seed';

/**
 * Section-level crash isolation (production-readiness item 2).
 *
 * Before this contract the app had ONE recovery surface: the route-level
 * `ErrorBoundary` in `app/_layout.tsx`. Every section screen stays mounted
 * inside that single route (`SECTION_SCREENS` in `app/index.tsx`), and Settings /
 * Weekly Review / Plan / Achievements are overlays in the same tree — so one
 * render-time throw anywhere replaced the WHOLE app with "Something went wrong".
 * A user could not switch tabs and could not open Settings, which owns the only
 * portable-backup export path: a single-screen bug became a data lock-out.
 *
 * INJECTION CHOICE (no test-only flag in app code — the released bundle must stay
 * identical in behaviour to the e2e bundle, see `scripts/build-dist-e2e.mjs`):
 * the fault is injected from OUTSIDE the app, on the browser API that exactly
 * one section reads during render. `OverviewScreen` renders the Today heading
 * through `formatTodayHeading` → `new Intl.DateTimeFormat(undefined, {
 * weekday: 'long', month: 'long', day: 'numeric' }).format(date)`
 * (`features/overview/overview.domain.ts`), and that `.format()` call is the
 * ONLY `Intl.DateTimeFormat` construction with a `.format()` invocation in the
 * whole app (verified: no other `format(` call site exists outside
 * `toLocale*` methods). Poisoning `Intl.DateTimeFormat.prototype.format` before
 * the app's first render therefore throws inside OverviewScreen's render — the
 * active section on boot — while every stubbed layer (theme, DB, presentation)
 * stays real.
 *
 * Why this is the honest fault for this contract: a hardened/locked-down browser
 * (or a broken ICU data deployment) is exactly the environment where a locale
 * API throws, and the audit's lock-out is about ONE section's render-time throw
 * taking the shell with it. The pointer is reversible at runtime (`page.evaluate`
 * restores the prototype), so "Try again" can be proven to recover.
 *
 * Assertions:
 *  a. Today is the failing surface (its in-place card is what "Today could not be
 *     shown" names) — the shell is NOT replaced by the root boundary's
 *     "Something went wrong";
 *  b. the tab rail still switches sections and the other sections render — a
 *     crash in one section no longer locks the user out;
 *  c. Settings still opens, from the crashed section's own recovery card (the
 *     portable backup escape hatch: the usual icon lives inside the header this
 *     crash replaced);
 *  d. "Try again" remounts only the crashed section: with the fault removed the
 *     surface recovers in place, without a reload.
 */

const TODAY_HEADING = /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), /;

/** Throw inside `Intl.DateTimeFormat(...).format(...)` — OverviewScreen's render path. */
async function poisonDateTimeFormat(page: import('@playwright/test').Page): Promise<void> {
  await page.addInitScript(() => {
    const prototype = (window as unknown as { Intl: typeof Intl }).Intl.DateTimeFormat.prototype;
    // The ORIGINAL accessor must be captured as a property descriptor:
    // `prototype.format` cannot be read (the native getter throws
    // "UnwrapDateTimeFormat called on incompatible receiver" when `this` is the
    // prototype), so a naive `const original = prototype.format` aborts the init
    // script before the poison is installed.
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'format');
    Object.defineProperty(prototype, 'format', {
      configurable: true,
      get() {
        return function poisonedFormat() {
          throw new Error('Intl.DateTimeFormat.format unavailable (E2E external fault)');
        };
      },
    });
    (window as unknown as { __shRestoreIntlFormat?: () => void }).__shRestoreIntlFormat = () => {
      if (descriptor) Object.defineProperty(prototype, 'format', descriptor);
    };
  });
}

test.describe('Section crash isolation', () => {
  test.beforeEach(async ({ page }) => {
    page.setDefaultNavigationTimeout(90_000);
    await goToTab(page, 'todos');
    await clearDatabase(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('a render-time throw in one section leaves the shell, rail and Settings reachable', async ({
    page,
  }) => {
    await poisonDateTimeFormat(page);
    await page.reload({ waitUntil: 'domcontentloaded' });

    // (a) The active section (Today) reports its own failure in place...
    const todayCard = page.getByText('Today could not be shown', { exact: true });
    await expect(todayCard).toBeVisible({ timeout: 15_000 });
    // ...and the app as a whole is still there: the root boundary's
    // whole-app "Something went wrong" surface never replaced the shell.
    await expect(page.getByText('Something went wrong', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible();
    // The recovery card says the rest of the app is fine (the user must not
    // assume their data is gone just because one surface failed).
    await expect(page.getByText(/Your other sections still work/i)).toBeVisible();

    // (b) Other sections still render: switch to To Do and prove real content.
    await goToTab(page, 'todos');
    await expect(page.getByText('To Do', { exact: true }).last()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Something went wrong', { exact: true })).toHaveCount(0);

    // Every section the boundary protects is still reachable and healthy.
    for (const tab of ['habits', 'pomodoro', 'workout', 'calories'] as const) {
      await goToTab(page, tab);
      await expect(page.getByText('Something went wrong', { exact: true })).toHaveCount(0);
    }

    // (c) Settings — the only portable-backup export path — is reachable from
    // the crashed section's own card. The usual "Open settings" icon lives in
    // that section's header, so the card carries the escape hatch itself (proving
    // the lock-out is actually fixed, not merely softened).
    await goToTab(page, 'overview');
    await expect(todayCard).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open settings', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Open Settings', exact: true }).click();
    await expect(page.getByText('Theme and display', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('button', { name: 'Close settings', exact: true }).click();
    await expect(todayCard).toBeVisible();

    // (d) "Try again" remounts the crashed section: with the external fault
    // removed the Today surface recovers in place (no reload).
    await page.evaluate(() => {
      (window as unknown as { __shRestoreIntlFormat?: () => void }).__shRestoreIntlFormat?.();
    });
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    await expect(todayCard).toHaveCount(0);
    await expect(page.getByText(TODAY_HEADING)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible();
  });

  test('the healthy path is unchanged: no recovery surface on a clean boot', async ({ page }) => {
    // The non-crash control: nothing in the shell renders a recovery card or the
    // root boundary on an ordinary boot, so the isolation costs nothing when a
    // section is healthy (and the visual goldens stay untouched).
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText(TODAY_HEADING)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/could not be shown/i)).toHaveCount(0);
    await expect(page.getByText('Something went wrong', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Try again', exact: true })).toHaveCount(0);
  });
});

/**
 * Overlay containment: Settings is a full-screen modal in the same shell tree, so
 * its render must not be able to kill the shell either. The fault is injected
 * the same way — an external browser-API poisoning, no app flag — but on a
 * surface ONLY Settings renders from a stored row.
 */
test.describe('Overlay crash containment', () => {
  test('a throw inside Settings keeps the shell alive and the modal dismissible', async ({
    page,
  }) => {
    await goToTab(page, 'todos');
    await clearDatabase(page);
    // `settingsShared.describeOutboxStatus` renders the retry instant through
    // `new Date(status.nextRetryAt).toLocaleTimeString()` — the ONLY
    // `toLocaleTimeString` call site on a booted app that a stored row can
    // reach (the other is the Pomodoro session log). Seeding a durable, well-shaped
    // `sync_status` with a failing attempt therefore makes the Settings modal
    // render that line while nothing else in the shell does.
    await seedSql(
      page,
      `INSERT OR REPLACE INTO app_meta (key, value)
       VALUES ('sync_status', '{"lastSuccessAt":null,"consecutiveFailures":1,"lastErrorMessage":"backup endpoint unreachable","nextRetryAt":"2026-10-13T11:30:00.000Z","blockedEntities":[]}');`,
    );
    await page.addInitScript(() => {
      const prototype = Date.prototype;
      const descriptor = Object.getOwnPropertyDescriptor(prototype, 'toLocaleTimeString');
      Object.defineProperty(prototype, 'toLocaleTimeString', {
        configurable: true,
        writable: true,
        value: function poisonedToLocaleTimeString() {
          throw new Error('Date.toLocaleTimeString unavailable (E2E external fault)');
        },
      });
      (
        window as unknown as { __shRestoreDateToLocaleTimeString?: () => void }
      ).__shRestoreDateToLocaleTimeString = () => {
        if (descriptor) Object.defineProperty(prototype, 'toLocaleTimeString', descriptor);
      };
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await page
      .getByRole('button', { name: /^(Open )?settings$/i })
      .first()
      .click();
    const settingsCard = page.getByText('Settings could not be shown', { exact: true });
    await expect(settingsCard).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Something went wrong', { exact: true })).toHaveCount(0);
    // The shell behind the overlay is untouched.
    await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible();

    // The overlay is dismissible in place: a crashed Settings must never trap the
    // user inside an undismissable recovery card (this is the escape hatch that
    // owns the portable backup).
    await page.getByRole('button', { name: 'Close', exact: true }).last().click();
    await expect(settingsCard).toHaveCount(0);
    await expect(page.getByText(TODAY_HEADING)).toBeVisible({ timeout: 15_000 });

    // Re-opening after the fault is cleared renders the real Settings surface.
    await page.evaluate(() => {
      (
        window as unknown as { __shRestoreDateToLocaleTimeString?: () => void }
      ).__shRestoreDateToLocaleTimeString?.();
    });
    await page
      .getByRole('button', { name: /^(Open )?settings$/i })
      .first()
      .click();
    await expect(page.getByText('Theme and display', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
  });
});
