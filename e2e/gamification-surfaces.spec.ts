import { expect, test, type Page } from './fixtures';
import { clearDatabase } from './helpers/db';
import { goToTab, hardReload } from './helpers/navigation';
import { switchSection } from './helpers/oracles';
import { seedFixture } from './helpers/seed';
import { auditPage } from './helpers/a11yAudit';

/**
 * P20 reward-surface geometry and legibility on V2 Passport (`TrophyVaultScreen`):
 *  - Passport renders Total XP, Best streak, and This week 7-day volt strip;
 *  - the week strip highlights active days cleanly without retired freeze UI;
 *  - the surface fits 360/375/390 with no horizontal overflow, and the rendered
 *    text/icon contrast audit is AA-clean in light (Sunlit Valley) and dark
 *    (Twilight Ridge) worlds.
 */

async function openPassport(page: Page) {
  await switchSection(page, 'momentum');
  const panel = page.locator('#sh-section-panel-momentum');
  await expect(panel.getByText('Passport', { exact: true }).first()).toBeVisible({
    timeout: 15_000,
  });
  return panel;
}

test.describe('P20 reward surfaces', () => {
  test.beforeEach(async ({ page }) => {
    page.setDefaultNavigationTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await goToTab(page, 'overview');
    await clearDatabase(page);
    await goToTab(page, 'overview');
  });

  test('week strip renders active day volt marks without retired freeze UI', async ({ page }) => {
    await switchSection(page, 'habits');
    const habitsPanel = page.locator('#sh-section-panel-habits');
    await habitsPanel.getByRole('button', { name: 'Add habit', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'New Habit' });
    await dialog.getByLabel('Habit name').fill('Morning run');
    await dialog.getByLabel('Daily target value').fill('1');
    await dialog.getByRole('button', { name: 'Create Habit', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 10_000 });
    await expect(habitsPanel.getByText('Morning run', { exact: true }).first()).toBeVisible();

    await habitsPanel.getByRole('button', { name: 'Check In Today', exact: true }).first().click();
    const celebrateBtn = page.getByRole('button', { name: 'Celebrate', exact: true }).first();
    await celebrateBtn.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => undefined);
    if (await celebrateBtn.isVisible().catch(() => false)) {
      await celebrateBtn.click({ force: true });
    }

    const panel = await openPassport(page);
    await expect(panel.getByText('Total XP', { exact: true })).toBeVisible();
    await expect(panel.getByText('Best streak', { exact: true })).toBeVisible();
    await expect(panel.getByText('This week', { exact: true })).toBeVisible();
    await expect(panel.getByLabel('1 active day in the last week')).toBeVisible({
      timeout: 15_000,
    });
    await expect(panel.getByText('Streak protection')).toHaveCount(0);

    // Count active volt-filled day circles inside the 7-day strip.
    const activeCircles = await page.evaluate(() => {
      const strip = document.querySelector('[aria-label="1 active day in the last week"]');
      if (!strip) return 0;
      let count = 0;
      for (const el of Array.from(strip.querySelectorAll<HTMLElement>('*'))) {
        const bg = getComputedStyle(el).backgroundColor;
        // Sunlit Valley volt (#B8DC28 -> rgb(184, 220, 40)) or Twilight Ridge (#CBEB48 -> rgb(203, 235, 72))
        if (bg === 'rgb(184, 220, 40)' || bg === 'rgb(203, 235, 72)') {
          count += 1;
        }
      }
      return count;
    });
    expect(activeCircles, 'Active volt marks in 7-day strip').toBe(1);
  });

  test('reward surfaces fit 360, 375 and 390 without horizontal overflow', async ({ page }) => {
    await seedFixture(page, 'TYPICAL');
    for (const width of [360, 375, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await goToTab(page, 'overview');
      const panel = await openPassport(page);
      await expect(panel.getByText('This week', { exact: true })).toBeVisible();

      const overflow = await page.evaluate(() => {
        const node = document.getElementById('sh-section-panel-momentum');
        let maxRight = 0;
        const offenders: string[] = [];
        const clipped: string[] = [];
        if (node) {
          for (const descendant of Array.from(node.querySelectorAll('*'))) {
            const rect = descendant.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) continue;
            if (getComputedStyle(descendant).position === 'fixed') continue;
            if (rect.right > maxRight) maxRight = rect.right;
            if (rect.right > window.innerWidth + 1) {
              offenders.push(
                `${descendant.tagName}.${(descendant.className || '').toString().slice(0, 30)}:${Math.round(rect.right)}:"${(descendant.textContent || '').slice(0, 20)}"`,
              );
            }
          }
          for (const scrollable of Array.from(node.querySelectorAll('*'))) {
            const style = getComputedStyle(scrollable);
            if (!/auto|scroll/.test(style.overflowX)) continue;
            if (scrollable.scrollWidth > scrollable.clientWidth + 1) {
              clipped.push(
                `${scrollable.tagName}:${scrollable.scrollWidth}>${scrollable.clientWidth}`,
              );
            }
          }
        }
        return {
          page: document.documentElement.scrollWidth,
          maxRight,
          clipped,
          offenders: offenders.slice(0, 8),
        };
      });
      expect(overflow.page, `${width}: no page-wide horizontal overflow`).toBeLessThanOrEqual(
        width + 1,
      );
      expect(
        overflow.maxRight,
        `${width}: no content extends past the viewport (${overflow.offenders.join(', ')})`,
      ).toBeLessThanOrEqual(width + 1);
      expect(overflow.clipped, `${width}: no horizontally clipped content`).toEqual([]);

      // Direct 1-tap navigation returns to Today without modal dismissal.
      await page
        .getByRole('tablist', { name: 'Section tabs' })
        .getByRole('tab', { name: 'Today', exact: true })
        .click();
      await expect(
        page
          .getByRole('tablist', { name: 'Section tabs' })
          .getByRole('tab', { name: 'Today', exact: true }),
      ).toHaveAttribute('aria-selected', 'true');
    }
  });

  test('the Passport surfaces are AA-clean in light and dark', async ({ page }) => {
    await seedFixture(page, 'TYPICAL');
    await page.evaluate(() => window.localStorage.setItem('superhabits.theme.mode', 'light'));
    await hardReload(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const lightPanel = await openPassport(page);
    await expect(lightPanel.getByText('This week', { exact: true })).toBeVisible();
    const light = await page.evaluate(auditPage);
    expect(light.contrast, 'Passport light: WCAG AA contrast').toEqual([]);
    expect(light.nameless, 'Passport light: controls without accessible names').toEqual([]);

    await page.evaluate(() => window.localStorage.setItem('superhabits.theme.mode', 'dark'));
    await hardReload(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const darkPanel = await openPassport(page);
    await expect(darkPanel.getByText('This week', { exact: true })).toBeVisible();
    const dark = await page.evaluate(auditPage);
    expect(dark.contrast, 'Passport dark: WCAG AA contrast').toEqual([]);
    expect(dark.nameless, 'Passport dark: controls without accessible names').toEqual([]);
  });
});
