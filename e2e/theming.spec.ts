import { expect, test } from './fixtures';
import { clearDatabase } from './helpers/db';
import { openSettingsScreen } from './helpers/commandObservation';

async function dismissStartupRestorePromptIfPresent(page: import('@playwright/test').Page) {
  const dismissButton = page.getByText('Not now', { exact: true });
  if (await dismissButton.isVisible().catch(() => false)) {
    await dismissButton.click();
  }
}

function getThemeIdAttr(page: import('@playwright/test').Page) {
  return page.evaluate(() => document.documentElement.getAttribute('data-theme-id'));
}

function getCssVar(page: import('@playwright/test').Page, name: string) {
  return page.evaluate(
    (varName) => getComputedStyle(document.documentElement).getPropertyValue(varName).trim(),
    name,
  );
}

test.describe('Theming', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('load');
    await clearDatabase(page);
  });

  test('defaults to the Light theme in Light mode', async ({ page }) => {
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);

    await page.getByRole('button', { name: 'Light', exact: true }).click();

    await expect.poll(() => getThemeIdAttr(page)).toBe('light');
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe(
      'light',
    );
  });

  test('matches the studio until a mode is chosen, and keeps both preferences', async ({
    page,
  }) => {
    const themeAttr = () =>
      page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    const stored = () =>
      page.evaluate(() => [
        localStorage.getItem('superhabits.theme.mode'),
        localStorage.getItem('superhabits.v3.worldTheme'),
      ]);

    await page.evaluate(() => localStorage.setItem('superhabits.v3.worldTheme', 'atelier'));
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);
    await expect.poll(themeAttr).toBe('light');
    expect(await stored()).toEqual([null, 'atelier']);

    await page.evaluate(() => localStorage.setItem('superhabits.v3.worldTheme', 'obsidian'));
    await openSettingsScreen(page);
    await expect.poll(themeAttr).toBe('dark');

    // An explicit choice wins over the studio, and never changes it.
    await page.getByRole('button', { name: 'Light', exact: true }).click();
    await expect.poll(themeAttr).toBe('light');
    await openSettingsScreen(page);
    await expect.poll(themeAttr).toBe('light');
    expect(await stored()).toEqual(['light', 'obsidian']);

    // Returning to Studio clears the choice instead of storing a new value.
    await page.getByRole('button', { name: 'Studio', exact: true }).click();
    await expect.poll(themeAttr).toBe('dark');
    await expect.poll(stored).toEqual([null, 'obsidian']);
  });

  test('selecting a night theme applies it immediately and persists across reload', async ({
    page,
  }) => {
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);

    // Fix mode to Dark first: in `system` mode, filling the night slot alone
    // doesn't flip visible appearance if the OS/browser reports light — that's
    // the intended no-surprise-theme-change behavior, not what this test covers.
    await page.getByRole('button', { name: 'Dark', exact: true }).click();
    await page.getByRole('button', { name: /Open theme picker/i }).click();
    await page.getByText('Night theme', { exact: true }).scrollIntoViewIfNeeded();
    await page.getByRole('radio', { name: /Nord Arctic, dark theme/i }).click();

    await expect.poll(() => getThemeIdAttr(page)).toBe('nord-arctic');
    // Nord Arctic's background token (#2e3440) should now be live as a CSS var.
    await expect.poll(() => getCssVar(page, '--sh-background')).toBe('#2e3440');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect.poll(() => getThemeIdAttr(page)).toBe('nord-arctic');
  });

  test('mode chips show the correct slot theme without losing the other slot', async ({ page }) => {
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);

    await page.getByRole('button', { name: 'Dark', exact: true }).click();
    await page.getByRole('button', { name: /Open theme picker/i }).click();
    await page.getByText('Night theme', { exact: true }).scrollIntoViewIfNeeded();
    await page.getByRole('radio', { name: /Cyberpunk Neon, dark theme/i }).click();
    await expect.poll(() => getThemeIdAttr(page)).toBe('cyberpunk-neon');

    await page.getByRole('button', { name: /Open theme picker/i }).click();
    await page.getByText('Day theme', { exact: true }).scrollIntoViewIfNeeded();
    await page.getByRole('radio', { name: /Ocean Teal, light theme/i }).click();
    await expect.poll(() => getThemeIdAttr(page)).toBe('ocean-teal');

    // Switching back to dark mode should still show Cyberpunk Neon, not the default Dark.
    await page.getByRole('button', { name: 'Dark', exact: true }).click();
    await expect.poll(() => getThemeIdAttr(page)).toBe('cyberpunk-neon');
  });
});
