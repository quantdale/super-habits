import { test, expect } from './fixtures';
import { goToTab } from './helpers/navigation';
import { switchSection } from './helpers/oracles';
import { clearDatabase } from './helpers/db';
import { seedSql } from './helpers/seed';

/**
 * Section-level crash isolation (production-readiness item 2).
 *
 * Before this contract the app had ONE recovery surface: the route-level
 * `ErrorBoundary` in `app/_layout.tsx`. In V2 Living Sanctuary
 * (`reboot/shell/RebootAppShell.tsx`), both the active studio panel AND the
 * full-screen `<SettingsScreen />` modal are wrapped in `SectionErrorBoundary`
 * so a render-time throw in one surface never replaces the shell with
 * "Something went wrong" or locks the user out of portable backup export.
 *
 * INJECTION CHOICE (no test-only flag in app code — the released bundle must stay
 * identical in behaviour to the e2e bundle, see `scripts/build-dist-e2e.mjs`):
 * the fault is injected from OUTSIDE the app, on the browser API that exactly
 * one section reads during render. `SanctuaryHome` (Today) formats today's date
 * label through `new Date().toLocaleDateString('en-US', ...)`
 * (`reboot/screens/SanctuaryHome.tsx`), and that is the ONLY
 * `toLocaleDateString` call site across `reboot/`, `features/settings/`, and
 * `core/`. Poisoning `Date.prototype.toLocaleDateString` before the app's first
 * render therefore throws inside `SanctuaryHome`'s render — the active section
 * on boot — while every other studio and Settings stay healthy.
 *
 * The poison is reversible at runtime (`page.evaluate` restores the prototype),
 * so "Try again" can be proven to recover in place without a reload.
 */

const TODAY_DATE_LABEL = /^(MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUNDAY), /i;

/** Throw inside `Date.prototype.toLocaleDateString(...)` — SanctuaryHome's render path. */
async function poisonDateToLocaleDateString(page: import('@playwright/test').Page): Promise<void> {
  await page.addInitScript(() => {
    const prototype = Date.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'toLocaleDateString');
    Object.defineProperty(prototype, 'toLocaleDateString', {
      configurable: true,
      writable: true,
      value: function poisonedToLocaleDateString() {
        throw new Error('Date.toLocaleDateString unavailable (E2E external fault)');
      },
    });
    (
      window as unknown as { __shRestoreDateToLocaleDateString?: () => void }
    ).__shRestoreDateToLocaleDateString = () => {
      if (descriptor) Object.defineProperty(prototype, 'toLocaleDateString', descriptor);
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
    await poisonDateToLocaleDateString(page);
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

    // (b) Other sections still render via in-app rail switch (no reload):
    // switch to Tasks and prove real content renders cleanly.
    await switchSection(page, 'todos');
    await expect(
      page.locator('#sh-section-panel-todos').getByText('Tasks', { exact: true }).first(),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Something went wrong', { exact: true })).toHaveCount(0);

    // Every other studio the boundary protects is still reachable and healthy.
    for (const tab of ['habits', 'pomodoro', 'workout', 'calories'] as const) {
      await switchSection(page, tab);
      await expect(page.getByText('Something went wrong', { exact: true })).toHaveCount(0);
    }

    // (c) Settings — the portable-backup export path — is reachable directly
    // from the crashed Today section's own recovery card.
    await page
      .getByRole('tablist', { name: 'Section tabs' })
      .getByRole('tab', { name: 'Today', exact: true })
      .click();
    await expect(todayCard).toBeVisible({ timeout: 15_000 });
    await page
      .locator('#sh-section-panel-overview')
      .getByRole('button', { name: 'Open Settings', exact: true })
      .click();
    await expect(page.getByText('Theme and display', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('button', { name: 'Close settings', exact: true }).click();
    await expect(todayCard).toBeVisible();

    // (d) "Try again" remounts the crashed section: with the external fault
    // removed the Today surface recovers in place (no reload).
    await page.evaluate(() => {
      (
        window as unknown as { __shRestoreDateToLocaleDateString?: () => void }
      ).__shRestoreDateToLocaleDateString?.();
    });
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    await expect(todayCard).toHaveCount(0);
    await expect(
      page.locator('#sh-section-panel-overview').getByText(TODAY_DATE_LABEL).first(),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible();
  });

  test('the healthy path is unchanged: no recovery surface on a clean boot', async ({ page }) => {
    // The non-crash control: nothing in the shell renders a recovery card or the
    // root boundary on an ordinary boot, so the isolation costs nothing when a
    // section is healthy (and the visual goldens stay untouched).
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(
      page.locator('#sh-section-panel-overview').getByText(TODAY_DATE_LABEL).first(),
    ).toBeVisible({ timeout: 15_000 });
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
    // reach. Seeding a durable, well-shaped `sync_status` with a failing
    // attempt therefore makes Settings throw during render while nothing else
    // in the shell does.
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
    await expect(
      page.locator('#sh-section-panel-overview').getByText(TODAY_DATE_LABEL).first(),
    ).toBeVisible({ timeout: 15_000 });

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
