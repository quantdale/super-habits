import { test, expect, type Page } from './fixtures';
import type { Locator } from '@playwright/test';
import { seedFixture } from './helpers/seed';
import { resetAll } from './helpers/reset';
import { installClock } from './helpers/clock';
import { goToTab } from './helpers/navigation';
import { switchSection } from './helpers/oracles';

/**
 * W15 — persistent visual regression baselines for V2 Living Sanctuary.
 *
 * Determinism contract (design D15.2):
 *  - hermetic `build:e2e` artifact (the Supabase leak guard must report 0 hosts);
 *  - `resetAll` + `seedFixture` per snapshot, so no state leaks between cases;
 *  - a FIXED clock installed before the app's first render, so the date
 *    heading, greeting and week strips are constant;
 *  - explicit `document.fonts.ready` + required font & icon family loads;
 *  - reduced motion emulated AND animations disabled at capture time;
 *  - explicit viewport per snapshot and `deviceScaleFactor: 1` from the project;
 *  - a real semantic assertion before every capture, so a still-loading or
 *    error surface fails instead of becoming a golden.
 *
 * Baselines live under `e2e/__screenshots__/visual-regression.spec.ts/`.
 * Regenerate deliberately with `--update-snapshots`, never in CI.
 */

const FIXED_LOCAL_TIME = '2026-10-13T19:30:00';

const PHONE = { width: 390, height: 844 };
const PHONE_NARROW = { width: 360, height: 740 };
const TABLET = { width: 768, height: 1024 };
const DESKTOP = { width: 1280, height: 800 };

const APP_FONT_FAMILIES = [
  'Nunito_400Regular',
  'Nunito_600SemiBold',
  'Nunito_700Bold',
  'Nunito_800ExtraBold',
  'Nunito_900Black',
] as const;

/**
 * Icon-glyph families registered by `@expo/vector-icons`:
 * - `material`: Settings / Pop UI (`MaterialIcons`)
 * - `ionicons`: V2 Living Sanctuary (`Ionicons`)
 */
const ICON_FONT_FAMILIES = ['material', 'ionicons'] as const;

const SETTLE_TIMEOUT_MS = 4000;

/**
 * Settle after the semantic assertion.
 *
 * Waits on fonts (app + material/ionicons), any inactive `[aria-hidden="true"][inert]`
 * sections reaching opacity 0 (fail-closed), and any active visible `[role="tabpanel"]`
 * reaching opacity >= 0.99.
 */
async function settle(page: Page): Promise<void> {
  const diagnostics = await page.evaluate(
    async ({
      families,
      iconFamilies,
      timeoutMs,
    }: {
      families: readonly string[];
      iconFamilies: readonly string[];
      timeoutMs: number;
    }) => {
      const fontFailures: string[] = [];
      await Promise.all(
        families.map(async (family) => {
          try {
            await document.fonts.load(`16px ${family}`);
          } catch (error) {
            fontFailures.push(
              `${family} (${error instanceof Error ? error.message : String(error)})`,
            );
          }
        }),
      );
      if (fontFailures.length > 0) {
        return { fontFailures, unmetSections: [] as string[] };
      }
      await document.fonts.ready;
      const allFaces = (): FontFace[] =>
        Array.from(document.fonts as unknown as Iterable<FontFace>);
      const required = [...families, ...iconFamilies];
      const faceIsPending = (family: string): boolean => {
        const faces = allFaces().filter((face) => face.family.replace(/["']/g, '') === family);
        return faces.some((face) => face.status !== 'loaded');
      };
      const deadlineForFaces = Date.now() + timeoutMs;
      for (;;) {
        for (const family of iconFamilies) {
          try {
            await document.fonts.load(`16px ${family}`);
          } catch {
            // Best-effort icon family priming.
          }
        }
        if (!required.some(faceIsPending)) break;
        if (Date.now() >= deadlineForFaces) break;
        await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
      }

      const describeSection = (el: HTMLElement): string => {
        const opacity = Number.parseFloat(getComputedStyle(el).opacity);
        const id = el.id ? `#${el.id}` : '';
        const classes =
          typeof el.className === 'string' && el.className.trim().length > 0
            ? `.${el.className.trim().split(/\s+/).slice(0, 3).join('.')}`
            : '';
        return `${el.tagName}${id}${classes} opacity=${Number.isFinite(opacity) ? opacity : 'non-finite'}`;
      };

      const unmetSections = () => {
        const stuckHidden = Array.from(
          document.querySelectorAll<HTMLElement>('[aria-hidden="true"]'),
        ).filter((el) => {
          if (!el.hasAttribute('inert')) return false;
          const opacity = Number.parseFloat(getComputedStyle(el).opacity);
          return !(Number.isFinite(opacity) && opacity <= 0.001);
        });
        const unsettledActive = Array.from(
          document.querySelectorAll<HTMLElement>('[role="tabpanel"]:not([aria-hidden="true"])'),
        ).filter((el) => {
          const style = getComputedStyle(el);
          if (style.display === 'none') return false;
          const opacity = Number.parseFloat(style.opacity);
          return !(Number.isFinite(opacity) && opacity >= 0.99);
        });
        return [...stuckHidden, ...unsettledActive];
      };

      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline && unmetSections().length > 0) {
        await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
      }
      await document.fonts.ready;
      return {
        fontFailures,
        unmetSections: unmetSections().map(describeSection),
      };
    },
    { families: APP_FONT_FAMILIES, iconFamilies: ICON_FONT_FAMILIES, timeoutMs: SETTLE_TIMEOUT_MS },
  );

  if (diagnostics.fontFailures.length > 0) {
    throw new Error(
      `visual settle: required font load failed — ${diagnostics.fontFailures.join('; ')}. ` +
        'Capture refused before toHaveScreenshot.',
    );
  }
  if (diagnostics.unmetSections.length > 0) {
    throw new Error(
      `visual settle: section readiness unmet after ${SETTLE_TIMEOUT_MS}ms — ` +
        `${diagnostics.unmetSections.length} inactive hidden section(s) still not fully transparent: ` +
        `${diagnostics.unmetSections.join('; ')}. Capture refused before toHaveScreenshot.`,
    );
  }
  await page.waitForTimeout(80);
}

async function prepareCapture(page: Page, scrollTop = 0): Promise<void> {
  await page.evaluate((y) => {
    const scrollables = Array.from(document.querySelectorAll<HTMLElement>('*')).filter((el) => {
      const style = getComputedStyle(el);
      return /(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 1;
    });
    for (const el of scrollables) el.scrollTop = y;
    window.scrollTo(0, y);
  }, scrollTop);
  await page.waitForTimeout(100);
  await settle(page);
}

async function capture(
  page: Page,
  name: string,
  opts: { scrollTop?: number; reveal?: Locator } = {},
): Promise<void> {
  await prepareCapture(page, opts.scrollTop ?? 0);
  if (opts.reveal) {
    await opts.reveal.scrollIntoViewIfNeeded();
    await settle(page);
    await expect(opts.reveal).toBeInViewport({ ratio: 1 });
  }
  await expect(page).toHaveScreenshot(`${name}.png`, {
    animations: 'disabled',
    caret: 'hide',
    maxDiffPixels: 0,
  });
}

async function openWithFixture(
  page: Page,
  viewport: { width: number; height: number },
  fixture: 'SMALL' | 'TYPICAL' | 'HEAVY' | null,
): Promise<void> {
  await page.setViewportSize(viewport);
  await goToTab(page, 'overview');
  if (fixture) {
    await seedFixture(page, fixture);
  } else {
    await resetAll(page);
  }
  // Explicitly pin BOTH V2 World Theme (`atelier` light) and Settings theme (`light`).
  await page.evaluate(() => {
    window.localStorage.setItem('superhabits.v3.worldTheme', 'atelier');
    window.localStorage.setItem('superhabits.theme.mode', 'light');
  });
  await goToTab(page, 'overview');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light', { timeout: 20_000 });
  await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible({
    timeout: 20_000,
  });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dbReady))
    .toBe('true');
  if (fixture === 'TYPICAL' || fixture === 'HEAVY') {
    await expect(page.getByText('Good evening', { exact: true }).first()).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole('button', { name: /^Start \d+m Focus$/i }).first()).toBeVisible({
      timeout: 20_000,
    });
    await expectHydratedStreak(page);
  } else if (fixture === null) {
    await expect(page.getByText('Good evening', { exact: true }).first()).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole('button', { name: 'Try a Demo Day', exact: true })).toBeVisible({
      timeout: 20_000,
    });
  }
}

/**
 * Apply dark appearance across BOTH V2 World Theme (`obsidian`) and Settings (`dark`).
 */
async function setDarkMode(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.localStorage.setItem('superhabits.v3.worldTheme', 'obsidian');
    window.localStorage.setItem('superhabits.theme.mode', 'dark');
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark', { timeout: 20_000 });
  await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible({
    timeout: 20_000,
  });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dbReady))
    .toBe('true');
  await expectHydratedStreak(page);
}

// Wait for the seeded streak on the single Passport control at either breakpoint.
async function expectHydratedStreak(page: Page): Promise<void> {
  const passport = page.getByRole('tab', { name: 'Passport', exact: true });
  if (await passport.count()) {
    await expect(passport).toBeVisible({ timeout: 20_000 });
    await expect(passport).toContainText(/[1-9]\d*d streak/, { timeout: 20_000 });
  } else {
    await expect(
      page.getByRole('button', { name: /Open Passport, [1-9]\d* day streak/ }),
    ).toBeVisible({ timeout: 20_000 });
  }
}

async function openSettings(page: Page): Promise<void> {
  await page
    .getByRole('button', { name: /^(Open )?settings$/i })
    .first()
    .click();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Theme and display', { exact: true })).toBeVisible({
    timeout: 20_000,
  });
}

test.beforeEach(async ({ page }) => {
  await installClock(page, FIXED_LOCAL_TIME);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

// ---------------------------------------------------------------------------
// Global shell
// ---------------------------------------------------------------------------

test.describe('W15 shell', () => {
  test('today first-run (phone, light)', async ({ page }) => {
    await openWithFixture(page, PHONE, null);
    await expect(page.getByText('Good evening', { exact: true })).toBeVisible();
    await capture(page, 'shell-today-first-run-390-light');
  });

  test('today populated (phone, light)', async ({ page }) => {
    await openWithFixture(page, PHONE, 'TYPICAL');
    await expect(page.getByText('Good evening', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Start \d+m Focus$/i }).first()).toBeVisible();
    await capture(page, 'shell-today-390-light');
  });

  test('today populated (phone, dark)', async ({ page }) => {
    await openWithFixture(page, PHONE, 'TYPICAL');
    await setDarkMode(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('button', { name: /^Start \d+m Focus$/i }).first()).toBeVisible({
      timeout: 20_000,
    });
    await capture(page, 'shell-today-390-dark');
  });

  test('today populated (tablet, light)', async ({ page }) => {
    await openWithFixture(page, TABLET, 'TYPICAL');
    await expect(page.getByRole('button', { name: /^Start \d+m Focus$/i }).first()).toBeVisible();
    await capture(page, 'shell-today-768-light');
  });

  test('today populated (desktop rail, light)', async ({ page }) => {
    await openWithFixture(page, DESKTOP, 'TYPICAL');
    await expect(page.getByRole('button', { name: /^Start \d+m Focus$/i }).first()).toBeVisible();
    await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible();
    await capture(page, 'shell-today-1280-light');
  });
});

// ---------------------------------------------------------------------------
// Primary destinations
// ---------------------------------------------------------------------------

test.describe('W15 primary destinations', () => {
  test('to do typical (phone, light)', async ({ page }) => {
    await openWithFixture(page, PHONE, 'TYPICAL');
    await switchSection(page, 'todos');
    await expect(
      page
        .locator('#sh-section-panel-todos')
        .getByRole('checkbox', { name: 'Complete Task 4', exact: true }),
    ).toBeVisible({ timeout: 20_000 });
    await capture(page, 'todos-390-light');
  });

  test('to do long title (phone, light)', async ({ page }) => {
    await openWithFixture(page, PHONE, 'TYPICAL');
    await switchSection(page, 'todos');
    const panel = page.locator('#sh-section-panel-todos');
    await expect(panel.getByRole('checkbox', { name: 'Complete Task 4', exact: true })).toBeVisible(
      {
        timeout: 20_000,
      },
    );
    const longTitle =
      'Call the insurance company about the renewed policy premium schedule before the end of the quarterly billing window';
    const composer = panel.getByPlaceholder('Add a task...', { exact: true });
    await expect(composer).toBeVisible({ timeout: 20_000 });
    await composer.click();
    await composer.fill(longTitle);
    await expect(composer).toHaveValue(longTitle);
    const addButton = panel.getByRole('button', { name: 'Add', exact: true });
    await expect(addButton).toBeEnabled();
    await addButton.click();
    const rowCheckbox = panel.getByRole('checkbox', { name: `Complete ${longTitle}`, exact: true });
    await expect(rowCheckbox).toBeVisible({ timeout: 20_000 });
    // The confirmation message sits over the bottom rows until it leaves.
    await expect(page.getByText('Task added', { exact: true })).toHaveCount(0, { timeout: 15_000 });
    await capture(page, 'todos-long-title-390-light', { reveal: rowCheckbox });
  });

  test('to do HEAVY (desktop, light)', async ({ page }) => {
    await openWithFixture(page, DESKTOP, 'HEAVY');
    await switchSection(page, 'todos');
    await expect(
      page
        .locator('#sh-section-panel-todos')
        .getByRole('checkbox', { name: 'Complete Task 4', exact: true }),
    ).toBeVisible({ timeout: 30_000 });
    await capture(page, 'todos-heavy-1280-light');
  });

  test('to do dark (phone, dark)', async ({ page }) => {
    await openWithFixture(page, PHONE, 'TYPICAL');
    await setDarkMode(page);
    await switchSection(page, 'todos');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(
      page
        .locator('#sh-section-panel-todos')
        .getByRole('checkbox', { name: 'Complete Task 4', exact: true }),
    ).toBeVisible({ timeout: 20_000 });
    await capture(page, 'todos-390-dark');
  });

  test('habits populated (phone, light)', async ({ page }) => {
    await openWithFixture(page, PHONE, 'TYPICAL');
    await switchSection(page, 'habits');
    await expect(
      page
        .locator('#sh-section-panel-habits')
        .getByRole('button', { name: /^Open Habit \d+/ })
        .first(),
    ).toBeVisible({ timeout: 20_000 });
    await capture(page, 'habits-390-light');
  });

  test('habits quantitative check-in (phone, light)', async ({ page }) => {
    await openWithFixture(page, PHONE, 'TYPICAL');
    await switchSection(page, 'habits');
    const detailBtn = page
      .locator('#sh-section-panel-habits')
      .getByRole('button', { name: /^Open Habit 2 details/ })
      .first();
    await expect(detailBtn).toBeVisible({ timeout: 20_000 });
    await detailBtn.click();
    await expect(page.getByRole('dialog', { name: 'Habit 2' })).toBeVisible({ timeout: 20_000 });
    await capture(page, 'habits-quantitative-detail-390-light');
  });

  test('focus idle (phone, light)', async ({ page }) => {
    await openWithFixture(page, PHONE, 'TYPICAL');
    await switchSection(page, 'pomodoro');
    await expect(
      page
        .locator('#sh-section-panel-pomodoro')
        .getByRole('button', { name: 'Start', exact: true }),
    ).toBeVisible({ timeout: 20_000 });
    await capture(page, 'focus-idle-390-light');
  });

  test('workout landing (phone, light)', async ({ page }) => {
    await openWithFixture(page, PHONE, 'TYPICAL');
    await switchSection(page, 'workout');
    await expect(
      page
        .locator('#sh-section-panel-workout')
        .getByRole('button', { name: 'New Routine', exact: true }),
    ).toBeVisible({ timeout: 20_000 });
    await capture(page, 'workout-landing-390-light');
  });

  test('calories day (phone, light)', async ({ page }) => {
    await openWithFixture(page, PHONE, 'TYPICAL');
    await switchSection(page, 'calories');
    await expect(
      page
        .locator('#sh-section-panel-calories')
        .getByRole('button', { name: 'Log food', exact: true }),
    ).toBeVisible({ timeout: 20_000 });
    await capture(page, 'calories-390-light');
  });

  test('calories day (phone, dark)', async ({ page }) => {
    await openWithFixture(page, PHONE, 'TYPICAL');
    await setDarkMode(page);
    await switchSection(page, 'calories');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(
      page
        .locator('#sh-section-panel-calories')
        .getByRole('button', { name: 'Log food', exact: true }),
    ).toBeVisible({ timeout: 20_000 });
    await capture(page, 'calories-390-dark');
  });
});

// ---------------------------------------------------------------------------
// States: empty / narrow
// ---------------------------------------------------------------------------

test.describe('W15 states', () => {
  test('to do empty (phone, light)', async ({ page }) => {
    await openWithFixture(page, PHONE_NARROW, null);
    await switchSection(page, 'todos');
    await expect(
      page.locator('#sh-section-panel-todos').getByText('Crisp & clear!', { exact: true }),
    ).toBeVisible({ timeout: 20_000 });
    await capture(page, 'todos-empty-360-light');
  });

  test('today first-run (narrow phone, light)', async ({ page }) => {
    await openWithFixture(page, PHONE_NARROW, null);
    await expect(page.getByText('Good evening', { exact: true })).toBeVisible();
    await capture(page, 'shell-today-first-run-360-light');
  });
});

// ---------------------------------------------------------------------------
// Overlays
// ---------------------------------------------------------------------------

test.describe('W15 overlays', () => {
  test('quick capture sheet (phone, light)', async ({ page }) => {
    await openWithFixture(page, PHONE, 'TYPICAL');
    await page.getByRole('button', { name: 'Quick Add', exact: true }).first().click();
    await expect(page.getByRole('dialog', { name: 'Quick Add' })).toBeVisible({
      timeout: 20_000,
    });
    await capture(page, 'quick-capture-390-light');
  });

  test('settings top grouped rows (phone, light)', async ({ page }) => {
    await openWithFixture(page, PHONE, 'TYPICAL');
    await openSettings(page);
    await expect(page.getByText('Current appearance', { exact: true })).toBeVisible();
    await capture(page, 'settings-top-390-light');
  });

  test('settings top grouped rows (desktop, dark)', async ({ page }) => {
    await openWithFixture(page, DESKTOP, 'TYPICAL');
    await setDarkMode(page);
    await openSettings(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByText('Current appearance', { exact: true })).toBeVisible();
    await capture(page, 'settings-top-1280-dark');
  });

  test('settings backup section (phone, light)', async ({ page }) => {
    await openWithFixture(page, PHONE, 'TYPICAL');
    await openSettings(page);
    const localOnlyLabel = page.getByText('Local-only on this device', { exact: true });
    await expect(localOnlyLabel).toBeVisible({ timeout: 20_000 });
    await capture(page, 'settings-backup-390-light', { reveal: localOnlyLabel });
  });

  test('achievements passport (phone, light)', async ({ page }) => {
    await openWithFixture(page, PHONE, 'TYPICAL');
    await switchSection(page, 'momentum');
    await expect(
      page.locator('#sh-section-panel-momentum').getByText('Passport', { exact: true }).first(),
    ).toBeVisible({ timeout: 20_000 });
    await capture(page, 'achievements-390-light');
  });
});

// ---------------------------------------------------------------------------
// Capture readiness self-checks (negative controls, spec
// `visual-capture-readiness`)
// ---------------------------------------------------------------------------

async function expectSettleFailure(page: Page, diagnostic: RegExp): Promise<void> {
  let failure: string | null = null;
  try {
    await settle(page);
  } catch (error) {
    failure = error instanceof Error ? error.message : String(error);
  }
  if (failure === null) {
    throw new Error('settle() unexpectedly succeeded — readiness must fail closed here');
  }
  expect(failure).toMatch(diagnostic);
}

test.describe('W15 capture readiness self-checks', () => {
  test('an inactive hidden section stuck opaque fails the capture with a named readiness diagnostic', async ({
    page,
  }) => {
    const updateMode = test.info().config.updateSnapshots;
    test.skip(
      updateMode === 'all' || updateMode === 'changed',
      'capture-level readiness control only runs in comparison mode, never in --update-snapshots mode',
    );
    await openWithFixture(page, PHONE, null);
    await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.className = 'readiness-probe-stuck';
      probe.setAttribute('aria-hidden', 'true');
      probe.setAttribute('inert', '');
      probe.style.opacity = '1';
      document.body.appendChild(probe);
    });
    let failure: string | null = null;
    try {
      await capture(page, 'shell-today-first-run-390-light');
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    }
    if (failure === null) {
      throw new Error('capture() reached toHaveScreenshot despite unmet section readiness');
    }
    expect(failure).toMatch(/visual settle: section readiness unmet[\s\S]*readiness-probe-stuck/);
    expect(failure).not.toMatch(/Screenshot comparison failed/);
  });

  test('a non-finite computed opacity is unmet readiness, not a pass', async ({ page }) => {
    await openWithFixture(page, PHONE, null);
    await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.className = 'readiness-probe-nonfinite';
      probe.setAttribute('aria-hidden', 'true');
      probe.setAttribute('inert', '');
      document.body.appendChild(probe);
      const originalGetComputedStyle = window.getComputedStyle.bind(window);
      (
        window as unknown as { getComputedStyle: typeof originalGetComputedStyle }
      ).getComputedStyle = (element, pseudoElt) => {
        const style = originalGetComputedStyle(element, pseudoElt);
        if (element !== probe) return style;
        return new Proxy(style, {
          get: (target, property) =>
            property === 'opacity' ? 'not-a-number' : Reflect.get(target, property),
        });
      };
    });
    await expectSettleFailure(page, /section readiness unmet[\s\S]*non-finite/);
  });

  test('a rejected required font load fails the capture naming the family', async ({ page }) => {
    await openWithFixture(page, PHONE, null);
    await page.evaluate(() => {
      const original = document.fonts.load.bind(document.fonts);
      document.fonts.load = (font: string, text?: string): Promise<FontFace[]> =>
        font.includes('Nunito_700Bold')
          ? Promise.reject(new Error('probe: required face rejected'))
          : original(font, text);
    });
    await expectSettleFailure(page, /required font load failed[\s\S]*Nunito_700Bold/);
  });

  test('a settled capture still compares strictly: a deliberate pixel perturbation fails', async ({
    page,
  }) => {
    const updateMode = test.info().config.updateSnapshots;
    test.skip(
      updateMode === 'all' || updateMode === 'changed',
      'strict-comparison control only runs in comparison mode, never in --update-snapshots mode',
    );
    await openWithFixture(page, PHONE, 'TYPICAL');
    await expect(page.getByText('Good evening', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Start \d+m Focus$/i }).first()).toBeVisible();
    await prepareCapture(page);
    const strict = {
      animations: 'disabled' as const,
      caret: 'hide' as const,
      maxDiffPixels: 0,
    };
    await expect(page).toHaveScreenshot('shell-today-390-light.png', strict);
    await page.evaluate(() => {
      const marker = document.createElement('div');
      marker.setAttribute('data-visual-perturbation', 'strict-comparison-control');
      marker.style.cssText =
        'position:fixed;top:0;right:0;width:16px;height:16px;background:#ff0000;z-index:2147483647;';
      document.body.appendChild(marker);
    });
    let comparisonFailure: string | null = null;
    try {
      await expect(page).toHaveScreenshot('shell-today-390-light.png', strict);
    } catch (error) {
      comparisonFailure = error instanceof Error ? error.message : String(error);
    }
    if (comparisonFailure === null) {
      throw new Error('the strict golden comparison accepted a perturbed capture');
    }
    expect(comparisonFailure).toMatch(/screenshot|snapshot/i);
    expect(comparisonFailure).not.toMatch(/visual settle:/);
  });
});
