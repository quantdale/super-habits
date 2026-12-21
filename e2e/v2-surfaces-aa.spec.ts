import { test, expect, type Page } from './fixtures';
import { seedFixture } from './helpers/seed';
import { switchSection } from './helpers/oracles';
import { auditPage } from './helpers/a11yAudit';

/**
 * Rendered accessibility sweep for populated V2 Living Sanctuary surfaces at
 * phone width (`390x844`).
 *
 * Uses the exact same helper (`e2e/helpers/a11yAudit.ts`: composited ancestor
 * background, WCAG relative luminance against rendered size/weight, 4.5:1 text
 * AA floor) and thresholds as `a11y.spec.ts` — seeded with the `TYPICAL`
 * fixture so every studio renders populated rows, progress widgets, and badges
 * instead of empty states.
 *
 * Covers:
 * - All 7 live V2 studios (`overview`, `habits`, `todos`, `pomodoro`,
 *   `workout`, `calories`, `momentum`) + the `Quick Add` (`Add to Your Day`)
 *   overlay across ALL 4 real V2 world themes (`superhabits.v3.worldTheme`:
 *   `atelier`, `obsidian`, `terrarium`, `sunset`).
 * - The full-screen `Settings` modal across the Pop/NativeWind Settings themes
 *   (`light`, `dark`, `nord-arctic`, `cyberpunk-neon`).
 */

const PHONE = { width: 390, height: 844 } as const;

type WorldTheme = 'atelier' | 'obsidian' | 'terrarium' | 'sunset';
const WORLD_THEMES: readonly WorldTheme[] = ['atelier', 'obsidian', 'terrarium', 'sunset'];

type SettingsAppearance = { label: string; mode: 'light' | 'dark'; themeId?: string };
const SETTINGS_THEMES: readonly SettingsAppearance[] = [
  { label: 'light', mode: 'light' },
  { label: 'dark', mode: 'dark' },
  { label: 'nord-arctic', mode: 'dark', themeId: 'nord-arctic' },
  { label: 'cyberpunk-neon', mode: 'dark', themeId: 'cyberpunk-neon' },
];

type Scope = { kind: 'overlay' } | { kind: 'panel'; panelId: string };
type Surface = {
  name: string;
  scope: Scope;
  open: (page: Page) => Promise<void>;
  close?: (page: Page) => Promise<void>;
};

const STUDIO_SURFACES: readonly Surface[] = [
  {
    name: 'today',
    scope: { kind: 'panel', panelId: 'sh-section-panel-overview' },
    open: async (page) => {
      await switchSection(page, 'overview');
    },
  },
  {
    name: 'habits',
    scope: { kind: 'panel', panelId: 'sh-section-panel-habits' },
    open: async (page) => {
      await switchSection(page, 'habits');
    },
  },
  {
    name: 'tasks',
    scope: { kind: 'panel', panelId: 'sh-section-panel-todos' },
    open: async (page) => {
      await switchSection(page, 'todos');
    },
  },
  {
    name: 'focus',
    scope: { kind: 'panel', panelId: 'sh-section-panel-pomodoro' },
    open: async (page) => {
      await switchSection(page, 'pomodoro');
    },
  },
  {
    name: 'workout',
    scope: { kind: 'panel', panelId: 'sh-section-panel-workout' },
    open: async (page) => {
      await switchSection(page, 'workout');
    },
  },
  {
    name: 'nutrition',
    scope: { kind: 'panel', panelId: 'sh-section-panel-calories' },
    open: async (page) => {
      await switchSection(page, 'calories');
    },
  },
  {
    name: 'passport',
    scope: { kind: 'panel', panelId: 'sh-section-panel-momentum' },
    open: async (page) => {
      await switchSection(page, 'momentum');
    },
  },
  {
    name: 'quick add',
    scope: { kind: 'overlay' },
    open: async (page) => {
      await switchSection(page, 'overview');
      await page.getByRole('button', { name: 'Quick Add', exact: true }).first().click();
      await expect(page.getByRole('dialog', { name: 'Add to Your Day' })).toBeVisible({
        timeout: 15_000,
      });
    },
    close: async (page) => {
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', { name: 'Add to Your Day' })).toHaveCount(0);
    },
  },
];

async function applyWorldTheme(page: Page, world: WorldTheme): Promise<void> {
  await page.evaluate((theme) => {
    window.localStorage.setItem('superhabits.v3.worldTheme', theme);
  }, world);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible({
    timeout: 30_000,
  });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dbReady))
    .toBe('true');
}

async function applySettingsTheme(page: Page, appearance: SettingsAppearance): Promise<void> {
  await page.evaluate((theme) => {
    window.localStorage.setItem('superhabits.theme.mode', theme.mode);
    if (theme.themeId) {
      window.localStorage.setItem(
        'superhabits.theme.slots.v2',
        JSON.stringify({ lightThemeId: 'light', darkThemeId: theme.themeId }),
      );
    } else {
      window.localStorage.removeItem('superhabits.theme.slots.v2');
    }
  }, appearance);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
    .toBe(appearance.mode);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme-id')))
    .toBe(appearance.themeId ?? appearance.mode);
  await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible({
    timeout: 30_000,
  });
}

async function auditSurface(page: Page, scope: Scope): Promise<string[]> {
  const hidden =
    scope.kind === 'panel'
      ? `[role="tablist"], [role="tabpanel"]:not(#${scope.panelId})`
      : '[role="tablist"], [role="tabpanel"]';
  await page.evaluate((selector) => {
    const style = document.createElement('style');
    style.id = 'v2-aa-audit-scope';
    style.textContent = `${selector} { display: none !important; }`;
    document.head.appendChild(style);
  }, hidden);
  const result = await page.evaluate(auditPage);
  await page.evaluate(() => document.getElementById('v2-aa-audit-scope')?.remove());

  const findings: string[] = [];
  if (result.contrast.length) findings.push(`contrast ${JSON.stringify(result.contrast)}`);
  if (result.nameless.length) findings.push(`nameless ${JSON.stringify(result.nameless)}`);
  if (result.duplicateIds.length) findings.push(`ids ${JSON.stringify(result.duplicateIds)}`);
  if (result.hiddenFocusable.length)
    findings.push(`hiddenFocus ${JSON.stringify(result.hiddenFocusable)}`);
  return findings;
}

test.describe('V2 populated surfaces AA audit', () => {
  for (const world of WORLD_THEMES) {
    test(`all seven populated studios and Quick Add are AA-clean (${world})`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ ...PHONE });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await seedFixture(page, 'TYPICAL');
      await applyWorldTheme(page, world);

      for (const surface of STUDIO_SURFACES) {
        await surface.open(page);
        const findings = await auditSurface(page, surface.scope);
        expect.soft(findings, `${world} / ${surface.name}`).toEqual([]);
        if (surface.close) await surface.close(page);
      }
    });
  }

  test('populated Settings modal is AA-clean across Settings themes', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ ...PHONE });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seedFixture(page, 'TYPICAL');

    for (const appearance of SETTINGS_THEMES) {
      await applySettingsTheme(page, appearance);
      await page
        .getByRole('button', { name: /^(Open )?settings$/i })
        .first()
        .click();
      await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText('Theme and display', { exact: true })).toBeVisible({
        timeout: 15_000,
      });
      const findings = await auditSurface(page, { kind: 'overlay' });
      expect.soft(findings, `settings / ${appearance.label}`).toEqual([]);
      await page.getByRole('button', { name: 'Close settings', exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'Settings' })).toHaveCount(0);
    }
  });
});
