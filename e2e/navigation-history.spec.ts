import { test, expect, type Page } from './fixtures';
import { sectionRail, sectionTab, TAB_LABELS } from './helpers/navigation';

/**
 * Runtime robustness: browser back/forward between sections must walk the
 * section history instead of abandoning the app. Section switches stamp
 * `history.state.superhabitsSection`, so Back returns to the previous section,
 * Forward re-enters the newer one, and a reload stays on the current section.
 */

const BAR = (page: Page) => sectionRail(page);

async function expectActive(page: Page, label: string) {
  await expect(sectionTab(page, label)).toHaveAttribute('aria-selected', 'true');
}

const WORKOUT_PANEL = (page: Page) => page.locator('#sh-section-panel-workout');
const OVERVIEW_PANEL = (page: Page) => page.locator('#sh-section-panel-overview');

async function expectWorkoutActive(page: Page) {
  await expect(WORKOUT_PANEL(page)).toBeVisible();
  await expect(OVERVIEW_PANEL(page)).toBeHidden();
  await expect(OVERVIEW_PANEL(page)).toHaveAttribute('aria-hidden', 'true');
}

test.describe('Deep-linked section hashes', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  test('direct load of /#workout adopts the Workout section and keeps the hash', async ({
    page,
  }) => {
    await page.goto('/#workout', { waitUntil: 'domcontentloaded' });
    await BAR(page).waitFor({ state: 'visible', timeout: 20_000 });
    await expectWorkoutActive(page);
    await expectActive(page, TAB_LABELS.workout);
    // expo-router history re-syncs run after the shell settles; the stamped
    // hash must survive them and the section must not fall back to overview.
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => window.location.hash)).toBe('#workout');
    await expectWorkoutActive(page);
  });

  test('retired /#health deep link falls back safely to Today without crashing', async ({
    page,
  }) => {
    await page.goto('/#health', { waitUntil: 'domcontentloaded' });
    await BAR(page).waitFor({ state: 'visible', timeout: 20_000 });
    await expectActive(page, TAB_LABELS.overview);
    await expect(page.locator('#sh-section-panel-health')).toHaveCount(0);
  });
});

test.describe('Browser back/forward between sections', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await BAR(page).waitFor({ state: 'visible', timeout: 20_000 });
    await expectActive(page, TAB_LABELS.overview);
  });

  test('back returns to the previous section instead of leaving the app', async ({ page }) => {
    await sectionTab(page, TAB_LABELS.todos).click();
    await expectActive(page, TAB_LABELS.todos);
    await sectionTab(page, TAB_LABELS.habits).click();
    await expectActive(page, TAB_LABELS.habits);

    await page.goBack();
    // The app must still be on screen, one section back.
    await expect(BAR(page)).toBeVisible();
    await expectActive(page, TAB_LABELS.todos);

    await page.goBack();
    await expectActive(page, TAB_LABELS.overview);
  });

  test('forward re-enters the newer section', async ({ page }) => {
    await sectionTab(page, TAB_LABELS.habits).click();
    await expectActive(page, TAB_LABELS.habits);

    await page.goBack();
    await expectActive(page, TAB_LABELS.overview);

    await page.goForward();
    await expect(BAR(page)).toBeVisible();
    await expectActive(page, TAB_LABELS.habits);
  });

  test('a reload stays on the current section', async ({ page }) => {
    await sectionTab(page, TAB_LABELS.calories).click();
    await expectActive(page, TAB_LABELS.calories);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await BAR(page).waitFor({ state: 'visible', timeout: 20_000 });
    await expectActive(page, TAB_LABELS.calories);
  });
});

type Dismissal = 'Escape' | 'Close button' | 'browser Back';

const SHEETS = [
  { name: 'Settings', opener: 'Open settings', dialog: 'Settings' },
  { name: 'Quick Add', opener: 'Quick Add', dialog: 'Quick Add' },
  { name: 'Themes', opener: 'Themes', dialog: 'Themes' },
] as const;
type Sheet = (typeof SHEETS)[number];
const DISMISSALS: readonly Dismissal[] = ['Escape', 'Close button', 'browser Back'];

type PageWithDraft = Window & { __draftNode?: Element };

async function boot(page: Page, url: string) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await BAR(page).waitFor({ state: 'visible', timeout: 20_000 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dbReady))
    .toBe('true');
}

const draftInput = (page: Page) =>
  page.locator('#sh-section-panel-todos').getByPlaceholder('Add a task').first();

async function typeDraft(page: Page) {
  await sectionTab(page, TAB_LABELS.todos).click();
  await draftInput(page).fill('Unsaved draft');
  await draftInput(page).evaluate((node) => {
    (window as PageWithDraft).__draftNode = node;
  });
}

async function expectDraftKept(page: Page) {
  await expect(draftInput(page)).toHaveValue('Unsaved draft');
  expect(
    await draftInput(page).evaluate((node) => (window as PageWithDraft).__draftNode === node),
    'the task field is still the same DOM node, so the app never remounted',
  ).toBe(true);
}

/** Opens a sheet from the keyboard, dismisses it, and waits out late history work. */
async function openAndDismiss(page: Page, sheet: Sheet, dismissal: Dismissal) {
  const opener = page.getByRole('button', { name: sheet.opener, exact: true }).first();
  await opener.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: sheet.dialog });
  await expect(dialog).toBeVisible();
  await expect
    .poll(() => dialog.evaluate((node) => node.contains(document.activeElement)))
    .toBe(true);
  if (dismissal === 'Escape') await page.keyboard.press('Escape');
  else if (dismissal === 'browser Back') await page.goBack();
  else
    await dialog
      .getByRole('button', { name: /^Close/ })
      .first()
      .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // Router history work is asynchronous; a remount used to land after the close.
  await page.waitForTimeout(500);
  await expect(opener).toBeFocused();
}

/**
 * Expo Router keeps one history record for every entry this app pushes. When it
 * was allowed to answer their popstate it reset its root, which remounted the
 * whole app and erased every draft behind the sheet.
 */
test.describe('Dismissing a sheet never remounts the app', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  for (const sheet of SHEETS) {
    for (const dismissal of DISMISSALS) {
      test(`${sheet.name} closed with ${dismissal} keeps the draft and focus`, async ({ page }) => {
        await boot(page, '/');
        await openAndDismiss(page, sheet, dismissal);
        await typeDraft(page);
        await openAndDismiss(page, sheet, dismissal);
        await expectDraftKept(page);
        await openAndDismiss(page, sheet, dismissal);
        await expectDraftKept(page);
        await expectActive(page, TAB_LABELS.todos);
      });
    }
  }

  for (const dismissal of DISMISSALS) {
    test(`the first ${dismissal} after a reload keeps the draft`, async ({ page }) => {
      await boot(page, '/#overview');
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(sectionTab(page, TAB_LABELS.overview)).toBeVisible({ timeout: 20_000 });
      await typeDraft(page);
      for (const sheet of SHEETS) await openAndDismiss(page, sheet, dismissal);
      await expectDraftKept(page);
    });
  }

  test('a direct Settings link closes to a focused control, then behaves normally', async ({
    page,
  }) => {
    await page.goto('/#settings', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible({ timeout: 20_000 });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(sectionTab(page, TAB_LABELS.overview)).toBeFocused();
    await typeDraft(page);
    for (const dismissal of DISMISSALS) await openAndDismiss(page, SHEETS[0], dismissal);
    await expectDraftKept(page);
  });

  test('Settings opened from Themes returns focus to Themes', async ({ page }) => {
    await boot(page, '/');
    await typeDraft(page);
    const themes = page.getByRole('button', { name: 'Themes', exact: true });
    await themes.focus();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Settings & Backup', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(themes).toBeFocused();
    await expectDraftKept(page);
  });

  test('Quick Add still announces the save, and the draft behind it survives', async ({ page }) => {
    await boot(page, '/');
    await openAndDismiss(page, SHEETS[1], 'Escape');
    await typeDraft(page);
    await page.getByRole('button', { name: 'Quick Add', exact: true }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Quick Add' });
    await dialog.getByLabel('Task title').fill('Buy milk');
    await page.keyboard.press('Enter');
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText('Task added').first()).toBeVisible();
    await expectDraftKept(page);
  });

  test('a running Focus timer never flashes back to its idle state', async ({ page }) => {
    await boot(page, '/');
    await openAndDismiss(page, SHEETS[0], 'Escape');
    await sectionTab(page, TAB_LABELS.pomodoro).click();
    const focus = page.locator('#sh-section-panel-pomodoro');
    await focus.getByRole('button', { name: 'Start', exact: true }).click();
    await expect(focus.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
    await page.evaluate(() => {
      const target = window as Window & { __idleSeen?: boolean };
      new MutationObserver(() => {
        const buttons = document.querySelectorAll('#sh-section-panel-pomodoro [role="button"]');
        for (const node of Array.from(buttons)) {
          const label = node.getAttribute('aria-label') ?? node.textContent?.trim();
          if (label === 'Start') target.__idleSeen = true;
        }
      }).observe(document.body, { childList: true, subtree: true });
    });
    for (const sheet of SHEETS) {
      for (const dismissal of DISMISSALS) await openAndDismiss(page, sheet, dismissal);
    }
    await expect(focus.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
    expect(
      await page.evaluate(() => (window as Window & { __idleSeen?: boolean }).__idleSeen),
    ).toBeUndefined();
  });
});

test.describe('Browser history stays walkable around sheets', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await boot(page, '/');
  });

  test('sheets leave no dead entries, and Forward reopens one without remounting', async ({
    page,
  }) => {
    await typeDraft(page);
    for (const sheet of SHEETS) await openAndDismiss(page, sheet, 'Escape');
    const length = await page.evaluate(() => window.history.length);
    for (const sheet of SHEETS) await openAndDismiss(page, sheet, 'Close button');
    expect(await page.evaluate(() => window.history.length)).toBe(length);

    await page.goForward();
    await expect(page.getByRole('dialog', { name: 'Themes' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expectDraftKept(page);

    // One Back leaves Tasks: every sheet consumed its own entry.
    await page.goBack();
    await expectActive(page, TAB_LABELS.overview);
    await page.goForward();
    await expectActive(page, TAB_LABELS.todos);
  });

  test('a real route change still reaches the router', async ({ page }) => {
    await sectionTab(page, TAB_LABELS.todos).click();
    await page.evaluate(() => {
      window.history.pushState(null, '', '/some-unknown-path');
      window.history.pushState(null, '', '/#habits');
    });
    await page.goBack();
    // The router matches the not-found route, which redirects home.
    await expect.poll(() => new URL(page.url()).pathname).toBe('/');
    await expect(BAR(page)).toBeVisible();
    await expect.poll(() => new URL(page.url()).hash).not.toBe('');

    // And our own entries keep working afterwards.
    await typeDraft(page);
    for (const dismissal of DISMISSALS) await openAndDismiss(page, SHEETS[0], dismissal);
    await expectDraftKept(page);
  });
});

const historyLength = (page: Page) => page.evaluate(() => window.history.length);

async function reload(page: Page) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dbReady))
    .toBe('true');
  // The router rewrites the entry again once its state settles after a reload.
  await page.waitForTimeout(500);
}

async function closeOverlay(page: Page, dismissal: Dismissal) {
  const dialog = page.getByRole('dialog');
  if (dismissal === 'Escape') await page.keyboard.press('Escape');
  else if (dismissal === 'browser Back') await page.goBack();
  else
    await dialog
      .getByRole('button', { name: /^Close/ })
      .first()
      .click();
  await expect(dialog).toHaveCount(0);
}

test.describe('Reloading with an overlay open', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await boot(page, '/');
    await sectionTab(page, TAB_LABELS.todos).click();
    await expectActive(page, TAB_LABELS.todos);
  });

  for (const sheet of SHEETS) {
    for (const dismissal of DISMISSALS) {
      test(`${sheet.name}, closed with ${dismissal}, leaves no extra Back step`, async ({
        page,
      }) => {
        await page.getByRole('button', { name: sheet.opener, exact: true }).first().click();
        const dialog = page.getByRole('dialog', { name: sheet.dialog });
        await expect(dialog).toBeVisible();
        const length = await historyLength(page);
        await reload(page);
        await expect(dialog).toBeVisible();
        await closeOverlay(page, dismissal);
        await expectActive(page, TAB_LABELS.todos);
        expect(await historyLength(page)).toBe(length);

        await page.goBack();
        await expectActive(page, TAB_LABELS.overview);
        await page.goForward();
        await expectActive(page, TAB_LABELS.todos);
      });
    }
  }

  test('Settings still knows its opener after Back, Forward and a second reload', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Open settings', exact: true }).click();
    await reload(page);
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.goForward();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
    await reload(page);
    await closeOverlay(page, 'Close button');
    await page.goBack();
    await expectActive(page, TAB_LABELS.overview);
  });

  test('Settings opened over Passport returns to Passport', async ({ page }) => {
    const passport = page.locator('#sh-section-panel-momentum');
    await page.getByRole('button', { name: /^Open Passport/ }).click();
    await page.getByRole('button', { name: 'Open settings', exact: true }).click();
    await reload(page);
    await closeOverlay(page, 'Close button');
    await expect(passport).toBeVisible();
    await page.goBack();
    await expectActive(page, TAB_LABELS.todos);
    await page.goForward();
    await expect(passport).toBeVisible();
  });
});

test.describe('Closing goes back exactly once', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  for (const sheet of SHEETS) {
    test(`a double press on Close ${sheet.name} stays in the studio`, async ({ page }) => {
      await boot(page, '/');
      await sectionTab(page, TAB_LABELS.todos).click();
      await page.getByRole('button', { name: sheet.opener, exact: true }).first().click();
      const close = page.getByRole('dialog').getByRole('button', { name: /^Close/ });
      await expect(close.first()).toBeVisible();
      // Both presses arrive before the browser has gone back.
      await close.first().evaluate((node: HTMLElement) => {
        node.click();
        node.click();
      });
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await page.waitForTimeout(500);
      await expectActive(page, TAB_LABELS.todos);
      // And the next overlay closes normally.
      await openAndDismiss(page, sheet, 'Close button');
      await expectActive(page, TAB_LABELS.todos);
    });
  }

  test('a followed #settings link closes over its own entry', async ({ page }) => {
    await boot(page, '/');
    await sectionTab(page, TAB_LABELS.todos).click();
    await page.evaluate(() => {
      window.location.hash = '#settings';
    });
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
    await closeOverlay(page, 'Close button');
    await expectActive(page, TAB_LABELS.todos);
    await page.goBack();
    await expectActive(page, TAB_LABELS.overview);
  });

  test('a direct Settings link never leaves the site, reloaded or not', async ({ page }) => {
    await page.goto('about:blank');
    await page.goto('/#settings', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible({ timeout: 20_000 });
    await reload(page);
    const length = await historyLength(page);
    await closeOverlay(page, 'Close button');
    await expectActive(page, TAB_LABELS.overview);
    await expect.poll(() => new URL(page.url()).hash).toBe('#overview');
    expect(await historyLength(page)).toBe(length);
  });
});

test('closing an overlay returns to the same scroll position', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await boot(page, '/');
  await page.getByRole('button', { name: /^Open Passport/ }).click();
  const canvasTop = (to?: number) =>
    page.locator('#sh-section-panel-momentum').evaluate((panel, top) => {
      const canvas = panel.parentElement!.parentElement!;
      if (top !== undefined) canvas.scrollTop = top;
      return canvas.scrollTop;
    }, to);
  await canvasTop(600);
  await expect.poll(() => canvasTop()).toBe(600);
  for (const [index, sheet] of SHEETS.entries()) {
    await openAndDismiss(page, sheet, DISMISSALS[index]);
    expect(await canvasTop(), sheet.name).toBe(600);
  }
});

test('Back past a studio dialog closes it with its studio', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page, '/');
  const passport = page.locator('#sh-section-panel-momentum');
  await page.getByRole('button', { name: /^Open Passport/ }).click();
  await passport.getByRole('tab', { name: /^Conservatory/ }).click();
  await passport.getByRole('button', { name: /^Growing now/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expectActive(page, TAB_LABELS.overview);
  await sectionTab(page, TAB_LABELS.habits).click();
  await expectActive(page, TAB_LABELS.habits);
});
