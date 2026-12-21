import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';
import { switchSection } from './helpers/oracles';
import { auditPage } from './helpers/a11yAudit';

/**
 * DOM-level accessibility conformance check: real rendered colour contrast
 * (WCAG relative luminance against the composited ancestor background),
 * accessible names on controls, duplicate DOM ids, and focusable descendants
 * inside `aria-hidden` subtrees.
 *
 * Covers:
 * - All 7 live V2 Living Sanctuary studios (`overview`, `habits`, `todos`,
 *   `pomodoro`, `workout`, `calories`, `momentum`) across all 4 real V2 world
 *   themes (`superhabits.v3.worldTheme`: `atelier`, `obsidian`, `terrarium`,
 *   `sunset`).
 * - The full-screen Settings modal across Settings themes (`light`, `dark`,
 *   `cyberpunk-neon` via `superhabits.theme.mode` / `superhabits.theme.slots.v2`).
 * - The Quick Add overlay (`Add to Your Day`), ARIA tab/tabpanel wiring,
 *   roving tabindex + arrow-key navigation, and modal dialog focus traps.
 */

const SECTIONS = [
  'overview',
  'habits',
  'todos',
  'pomodoro',
  'workout',
  'calories',
  'momentum',
] as const;

const WORLD_THEMES = ['atelier', 'obsidian', 'terrarium', 'sunset'] as const;
type WorldTheme = (typeof WORLD_THEMES)[number];

async function waitForPanelSettled(page: Page, section: string): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate((id) => {
          const el = document.getElementById(`sh-section-panel-${id}`);
          if (!el) return 0;
          return Number.parseFloat(getComputedStyle(el).opacity);
        }, section),
      { timeout: 10_000, intervals: [50, 100, 150] },
    )
    .toBeGreaterThanOrEqual(0.99);
}

async function applyWorldTheme(page: Page, world: WorldTheme): Promise<void> {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(
    page.getByRole('tablist', { name: 'Section tabs' }).getByRole('tab', { name: 'Today' }),
  ).toBeVisible({ timeout: 30_000 });
  if (world !== 'atelier') {
    await page.evaluate((theme) => {
      window.localStorage.setItem('superhabits.v3.worldTheme', theme);
    }, world);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('tablist', { name: 'Section tabs' }).getByRole('tab', { name: 'Today' }),
    ).toBeVisible({ timeout: 30_000 });
  }
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dbReady))
    .toBe('true');
  await waitForPanelSettled(page, 'overview');
}

async function auditSections(page: Page, label: string): Promise<void> {
  for (const section of SECTIONS) {
    if (section !== 'overview') {
      await switchSection(page, section);
    }
    await waitForPanelSettled(page, section);
    const result = await page.evaluate(auditPage);
    expect(result.contrast, `${label} ${section}: WCAG AA contrast`).toEqual([]);
    expect(result.nameless, `${label} ${section}: controls without accessible names`).toEqual([]);
    expect(result.duplicateIds, `${label} ${section}: duplicate element ids`).toEqual([]);
    expect(
      result.hiddenFocusable,
      `${label} ${section}: focusable content inside aria-hidden`,
    ).toEqual([]);
  }
}

test.describe('Accessibility conformance', () => {
  for (const world of WORLD_THEMES) {
    test(`all seven studios have no AA contrast, name, id, or hidden-focus defects (${world})`, async ({
      page,
    }) => {
      test.setTimeout(90_000);
      await applyWorldTheme(page, world);
      await auditSections(page, world);
    });
  }

  test('the Settings overlay has no name, id, or hidden-focus defects', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: /^(Open )?settings$/i }).first()).toBeVisible({
      timeout: 30_000,
    });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.dbReady))
      .toBe('true');
    await page
      .getByRole('button', { name: /^(Open )?settings$/i })
      .first()
      .click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Theme and display', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    const result = await page.evaluate(auditPage);
    expect(result.nameless, 'settings: controls without accessible names').toEqual([]);
    expect(result.duplicateIds, 'settings: duplicate element ids').toEqual([]);
    expect(result.hiddenFocusable, 'settings: focusable content inside aria-hidden').toEqual([]);
  });

  test('the Settings overlay has no AA contrast defects', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: /^(Open )?settings$/i }).first()).toBeVisible({
      timeout: 30_000,
    });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.dbReady))
      .toBe('true');
    await page
      .getByRole('button', { name: /^(Open )?settings$/i })
      .first()
      .click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Theme and display', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    const result = await page.evaluate(auditPage);
    expect(result.contrast, 'settings: WCAG AA contrast').toEqual([]);
  });

  // Dark appearances swap in brighter text variants and the gap-19
  // `readableAccent` derivation resolves accent text against theme tints;
  // audit the open Settings overlay in the dark theme.
  test('the Settings overlay is AA-clean in the dark theme', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('tablist', { name: 'Section tabs' }).getByRole('tab', { name: 'Today' }),
    ).toBeVisible({ timeout: 30_000 });
    await page.evaluate(() => localStorage.setItem('superhabits.theme.mode', 'dark'));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('tablist', { name: 'Section tabs' }).getByRole('tab', { name: 'Today' }),
    ).toBeVisible({ timeout: 30_000 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
      .toBe('dark');
    await page
      .getByRole('button', { name: /^(Open )?settings$/i })
      .first()
      .click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Theme and display', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    const result = await page.evaluate(auditPage);
    expect(result.contrast, 'settings dark: WCAG AA contrast').toEqual([]);
    expect(result.nameless, 'settings dark: controls without accessible names').toEqual([]);
    expect(result.duplicateIds, 'settings dark: duplicate element ids').toEqual([]);
    expect(result.hiddenFocusable, 'settings dark: focusable content inside aria-hidden').toEqual(
      [],
    );
  });

  // Cyberpunk Neon replaces the whole section accent set with neon hues
  // (sectionOverrides); audit the open Settings overlay under cyberpunk-neon.
  test('the Settings overlay is AA-clean in the cyberpunk-neon theme', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('tablist', { name: 'Section tabs' }).getByRole('tab', { name: 'Today' }),
    ).toBeVisible({ timeout: 30_000 });
    await page.evaluate(() => {
      localStorage.setItem('superhabits.theme.mode', 'dark');
      localStorage.setItem(
        'superhabits.theme.slots.v2',
        JSON.stringify({ lightThemeId: 'light', darkThemeId: 'cyberpunk-neon' }),
      );
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('tablist', { name: 'Section tabs' }).getByRole('tab', { name: 'Today' }),
    ).toBeVisible({ timeout: 30_000 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme-id')))
      .toBe('cyberpunk-neon');
    await page
      .getByRole('button', { name: /^(Open )?settings$/i })
      .first()
      .click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Theme and display', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    const result = await page.evaluate(auditPage);
    expect(result.contrast, 'settings cyberpunk: WCAG AA contrast').toEqual([]);
    expect(result.nameless, 'settings cyberpunk: controls without accessible names').toEqual([]);
    expect(result.duplicateIds, 'settings cyberpunk: duplicate element ids').toEqual([]);
    expect(
      result.hiddenFocusable,
      'settings cyberpunk: focusable content inside aria-hidden',
    ).toEqual([]);
  });

  // Quick Add ("Add to Your Day") is the V2 command-capture modal reachable
  // from the rail, mobile header, Today hero, or Cmd/Ctrl+K.
  test('the Quick Add overlay has no AA contrast, name, id, or hidden-focus defects', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('tablist', { name: 'Section tabs' }).getByRole('tab', { name: 'Today' }),
    ).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Quick Add', exact: true }).first().click();
    await expect(page.getByRole('dialog', { name: 'Add to Your Day' })).toBeVisible({
      timeout: 15_000,
    });
    const result = await page.evaluate(auditPage);
    expect(result.contrast, 'quick add: WCAG AA contrast').toEqual([]);
    expect(result.nameless, 'quick add: controls without accessible names').toEqual([]);
    expect(result.duplicateIds, 'quick add: duplicate element ids').toEqual([]);
    expect(result.hiddenFocusable, 'quick add: focusable content inside aria-hidden').toEqual([]);
  });

  // Audit C §11: primary navigation must emit a `tablist` whose children are
  // `tab`s wired via `aria-controls` / `aria-labelledby` to `tabpanel`s.
  test('the section tabs are ARIA tabs wired to their section panels', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const rail = page.getByRole('tablist', { name: 'Section tabs' });
    await expect(rail).toBeVisible({ timeout: 30_000 });
    await rail.getByRole('tab', { name: 'Today' }).waitFor({ timeout: 30_000 });

    // Every destination is a `tab`, and none of them is a `button`.
    const tabs = rail.getByRole('tab');
    expect(await tabs.count()).toBeGreaterThanOrEqual(6);
    expect(await rail.getByRole('button', { name: 'Today', exact: true }).count()).toBe(0);

    // Exactly one tab is selected, and aria-selected tracks navigation.
    await expect(rail.getByRole('tab', { selected: true })).toHaveCount(1);
    await expect(rail.getByRole('tab', { name: 'Today' })).toHaveAttribute('aria-selected', 'true');

    // Every tab controls a real section panel that labels itself by that tab.
    const wiring = await page.evaluate(() => {
      const tablist = document.querySelector('[aria-label="Section tabs"]');
      if (!tablist) return null;
      return Array.from(tablist.querySelectorAll('[role="tab"]')).map((tab) => {
        const controlsId = tab.getAttribute('aria-controls');
        const panel = controlsId ? document.getElementById(controlsId) : null;
        return {
          label: tab.getAttribute('aria-label'),
          selected: tab.getAttribute('aria-selected'),
          controlsId,
          panelExists: panel != null,
          panelRole: panel?.getAttribute('role') ?? null,
          panelLabelledBy: panel?.getAttribute('aria-labelledby') ?? null,
          tabId: tab.getAttribute('id'),
        };
      });
    });
    expect(wiring, 'the tablist is present').not.toBeNull();
    expect(wiring!.length).toBeGreaterThanOrEqual(6);
    for (const tab of wiring!) {
      expect(tab.controlsId, `${tab.label} has aria-controls`).toBeTruthy();
      expect(tab.panelExists, `${tab.label} controls an existing panel`).toBe(true);
      expect(tab.panelRole, `${tab.label} panel is a tabpanel`).toBe('tabpanel');
      expect(tab.panelLabelledBy, `${tab.label} panel is labelled by its tab`).toBe(tab.tabId);
    }
    expect(wiring!.filter((tab) => tab.selected === 'true')).toHaveLength(1);

    // Navigation moves the selection rather than adding a second selected tab.
    await rail.getByRole('tab', { name: 'Tasks', exact: true }).click();
    await expect(rail.getByRole('tab', { name: 'Tasks', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(rail.getByRole('tab', { name: 'Today' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
    await expect(rail.getByRole('tab', { selected: true })).toHaveCount(1);
  });

  // Audit C §4.7 #3 / §11: V2 modal dialogs must actually TRAP keyboard focus.
  for (const overlay of [
    {
      name: 'New Habit',
      open: async (page: Page) => {
        await switchSection(page, 'habits');
        await page.getByRole('button', { name: 'Add habit', exact: true }).first().click();
      },
      dialogName: 'New Habit',
    },
    {
      name: 'Quick Add',
      open: async (page: Page) => {
        await page.getByRole('button', { name: 'Quick Add', exact: true }).first().click();
      },
      dialogName: 'Add to Your Day',
    },
    {
      name: 'Plate a Dish',
      open: async (page: Page) => {
        await switchSection(page, 'calories');
        await page
          .locator('#sh-section-panel-calories')
          .getByRole('button', { name: 'Plate Meal', exact: true })
          .first()
          .click();
      },
      dialogName: 'Plate a Dish',
    },
  ]) {
    test(`the ${overlay.name} overlay traps keyboard focus`, async ({ page }) => {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await expect(
        page.getByRole('tablist', { name: 'Section tabs' }).getByRole('tab', { name: 'Today' }),
      ).toBeVisible({ timeout: 30_000 });
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dataset.dbReady))
        .toBe('true');
      await overlay.open(page);

      const dialog = page.getByRole('dialog', { name: overlay.dialogName });
      await expect(dialog).toBeVisible({ timeout: 15_000 });
      await expect(dialog).toHaveAttribute('aria-modal', 'true');

      const focusInsideDialog = () =>
        page.evaluate((name) => {
          const dialogs = Array.from(document.querySelectorAll('[role="dialog"]'));
          const target = dialogs.find((node) => node.getAttribute('aria-label') === name);
          if (!target) return false;
          return target.contains(document.activeElement);
        }, overlay.dialogName);

      // Identity of the currently focused control, so "focus stayed inside"
      // cannot pass vacuously by never moving at all.
      const focusedIdentity = () =>
        page.evaluate(() => {
          const active = document.activeElement as HTMLElement | null;
          if (!active) return null;
          return [
            active.tagName,
            active.getAttribute('role'),
            active.getAttribute('aria-label'),
            active.textContent?.trim().slice(0, 40),
          ]
            .filter(Boolean)
            .join('|');
        });

      await expect.poll(focusInsideDialog, { timeout: 5000 }).toBe(true);
      const stops = new Set<string>();
      const firstStop = await focusedIdentity();
      if (firstStop) stops.add(firstStop);
      for (let step = 1; step <= 40; step += 1) {
        await page.keyboard.press('Tab');
        expect(
          await focusInsideDialog(),
          `Tab ${step} stays inside the ${overlay.name} overlay`,
        ).toBe(true);
        const id = await focusedIdentity();
        if (id) stops.add(id);
      }
      expect(stops.size, `Tab visits multiple ${overlay.name} controls`).toBeGreaterThan(2);
      for (let step = 1; step <= 40; step += 1) {
        await page.keyboard.press('Shift+Tab');
        expect(
          await focusInsideDialog(),
          `Shift+Tab ${step} stays inside the ${overlay.name} overlay`,
        ).toBe(true);
      }
    });
  }

  // Audit C §4.7 #3: the section rail is a `tablist` with a roving tabindex
  // (exactly ONE tab has tabindex="0" — the selected one) and arrow-key navigation.
  test('the section rail uses a roving tabindex with arrow-key navigation', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const rail = page.getByRole('tablist', { name: 'Section tabs' });
    await expect(rail.getByRole('tab', { name: 'Today' })).toBeVisible({ timeout: 30_000 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.dbReady))
      .toBe('true');

    const tabStops = () =>
      page.evaluate(() => {
        const tablist = document.querySelector('[aria-label="Section tabs"]');
        if (!tablist) return null;
        return Array.from(tablist.querySelectorAll('[role="tab"]')).map((tab) => ({
          label: tab.getAttribute('aria-label'),
          tabIndex: tab.getAttribute('tabindex'),
          selected: tab.getAttribute('aria-selected'),
        }));
      });

    const before = await tabStops();
    expect(before, 'the section rail exposes tabs').not.toBeNull();
    expect(before!.filter((tab) => tab.tabIndex === '0').map((tab) => tab.label)).toEqual([
      'Today',
    ]);
    expect(before!.every((tab) => tab.tabIndex === '0' || tab.tabIndex === '-1')).toBe(true);

    // ArrowRight moves the selection forward along STUDIO_NAV_ITEMS (Today -> Habits -> Tasks).
    await rail.getByRole('tab', { name: 'Today' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(rail.getByRole('tab', { name: 'Habits', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const afterFirstRight = await tabStops();
    expect(afterFirstRight!.filter((tab) => tab.tabIndex === '0').map((tab) => tab.label)).toEqual([
      'Habits',
    ]);

    await page.keyboard.press('ArrowRight');
    await expect(rail.getByRole('tab', { name: 'Tasks', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const afterSecondRight = await tabStops();
    expect(afterSecondRight!.filter((tab) => tab.tabIndex === '0').map((tab) => tab.label)).toEqual(
      ['Tasks'],
    );

    // ArrowLeft moves it back.
    await page.keyboard.press('ArrowLeft');
    await expect(rail.getByRole('tab', { name: 'Habits', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await page.keyboard.press('ArrowLeft');
    await expect(rail.getByRole('tab', { name: 'Today' })).toHaveAttribute('aria-selected', 'true');
    const afterLeft = await tabStops();
    expect(afterLeft!.filter((tab) => tab.tabIndex === '0').map((tab) => tab.label)).toEqual([
      'Today',
    ]);
  });

  // Audit C §11: modal sheets must render as named, modal dialogs (`role="dialog"`,
  // `aria-modal="true"`, unique title per modal).
  test('modal sheets are named, modal dialogs', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const rail = page.getByRole('tablist', { name: 'Section tabs' });
    await expect(rail.getByRole('tab', { name: 'Habits', exact: true })).toBeVisible({
      timeout: 30_000,
    });
    await switchSection(page, 'habits');
    await page.getByRole('button', { name: 'Add habit', exact: true }).first().click();

    const habitDialog = page.getByRole('dialog', { name: 'New Habit' });
    await expect(habitDialog).toBeVisible({ timeout: 15_000 });
    await expect(habitDialog).toHaveAttribute('aria-modal', 'true');
    await expect(habitDialog.getByRole('button', { name: /Close/i }).first()).toBeVisible();

    // Dismissing removes the dialog from the role query entirely.
    await habitDialog.getByRole('button', { name: /Close/i }).first().click();
    await expect(page.getByRole('dialog', { name: 'New Habit' })).toHaveCount(0);

    // A second, differently-titled sheet proves the name is the sheet's own
    // title and not a constant applied to every modal.
    await switchSection(page, 'calories');
    await page
      .locator('#sh-section-panel-calories')
      .getByRole('button', { name: 'Plate Meal', exact: true })
      .first()
      .click();
    const mealDialog = page.getByRole('dialog', { name: 'Plate a Dish' });
    await expect(mealDialog).toBeVisible({ timeout: 15_000 });
    await expect(mealDialog).toHaveAttribute('aria-modal', 'true');
    await mealDialog.getByRole('button', { name: /Close/i }).first().click();
    await expect(page.getByRole('dialog', { name: 'Plate a Dish' })).toHaveCount(0);
  });
});
