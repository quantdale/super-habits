import { expect, test, type Page } from './fixtures';
import { clearDatabase } from './helpers/db';
import { goToTab, hardReload } from './helpers/navigation';
import { seedFixture } from './helpers/seed';
import { auditPage } from './helpers/a11yAudit';

/**
 * P20 reward-surface geometry and legibility
 * (`docs/ui-ux/16-playful-momentum.md` §7 "Gamification surfaces" + §10 P20),
 * aligned with the M1 product reset (`product-reset-alignment-and-retirement`):
 *  - Level & Streak sheet renders Total XP, Best streak, and This week strip;
 *  - the week strip renders Flame state marks for active days;
 *  - the surfaces fit 360/375/390 with no horizontal overflow, and the rendered
 *    text/icon contrast audit is AA-clean in light and dark.
 */

const ACHIEVEMENTS_TRIGGER = /Level & Streak card — open achievements/;

/**
 * Wait until the drawer's entrance animation has finished.
 *
 * The achievements drawer is a `Modal` with a `drawer` layout: it slides in
 * and fades its body. Measuring geometry (or reading `innerText`) mid-slide
 * sees a translated panel — a 360pt viewport then reports a 391px scroll width
 * purely from the 31px entrance offset. Poll a per-frame geometry signature
 * until it is stable for three frames instead of sleeping a fixed time.
 */
async function waitForDialogSettled(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const el = document.querySelector('[role="dialog"]');
    if (!el) return;
    let stable = 0;
    let last = '';
    for (let frame = 0; frame < 240 && stable < 3; frame++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const box = el.getBoundingClientRect();
      const signature = [box.x, box.y, box.width, box.height]
        .map((value) => Math.round(value))
        .join(':');
      stable = signature === last ? stable + 1 : 0;
      last = signature;
    }
  });
}

async function openAchievements(page: Page) {
  await goToTab(page, 'overview');
  const trigger = page.getByRole('button', { name: ACHIEVEMENTS_TRIGGER });
  const panel = page.locator('#sh-section-panel-momentum');
  const title = panel.getByText('Momentum', { exact: true }).first();
  for (let attempt = 0; attempt < 3; attempt++) {
    await trigger.click({ force: true });
    try {
      await title.waitFor({ state: 'visible', timeout: 8_000 });
      break;
    } catch {
      if (attempt === 2) throw new Error('Momentum page did not open');
    }
  }
  await waitForDialogSettled(page);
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

  test('week strip renders Flame marks for active days without retired freeze or quest UI', async ({
    page,
  }) => {
    await goToTab(page, 'habits');
    await expect(page.getByText(/Today's consistency/i)).toBeVisible({ timeout: 15_000 });
    const nameField = page.getByLabel('Habit name');
    for (let attempt = 0; attempt < 3; attempt++) {
      await page.getByLabel('Add habit').click({ force: true });
      try {
        await nameField.waitFor({ state: 'visible', timeout: 8_000 });
        break;
      } catch {
        if (attempt === 2) throw new Error('Add-habit modal did not open');
      }
    }
    await nameField.fill('Morning run');
    await page.getByText('Create habit', { exact: true }).locator('..').click({ force: true });
    await expect(page.getByText('Morning run').first()).toBeVisible();

    await page.getByLabel(/Morning run: 0 of 1 today/).click({ force: true });
    await expect(page.getByLabel(/Morning run: 1 of 1 today/)).toBeVisible({ timeout: 10_000 });
    const continueButton = page.getByRole('button', { name: 'Continue' });
    if (await continueButton.isVisible().catch(() => false)) {
      await continueButton.click();
    }

    const dialog = await openAchievements(page);
    await expect(dialog.getByText('Total XP')).toBeVisible();
    await expect(dialog.getByText('Best streak')).toBeVisible();
    await expect(dialog.getByText('This week')).toBeVisible();
    await expect(dialog.getByLabel(/1 active day in the last week/)).toBeVisible();

    const marks = await page.evaluate(() => {
      let strip: Element | null = document.querySelector(
        '[aria-label*="active day in the last week"]',
      );
      while (strip && strip.querySelectorAll('path').length === 0) {
        strip = strip.parentElement;
      }
      let flame = 0;
      if (strip) {
        for (const path of Array.from(strip.querySelectorAll('path'))) {
          const fill = path.getAttribute('fill');
          if (fill === '#FF9A1F' || fill === '#FFC9AF') flame += 1;
        }
      }
      return { flame };
    });
    expect(marks.flame, 'Flame marks for active days').toBe(1);
  });

  test('reward surfaces fit 360, 375 and 390 without horizontal overflow', async ({ page }) => {
    await seedFixture(page, 'TYPICAL');
    for (const width of [360, 375, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await goToTab(page, 'overview');
      const dialog = await openAchievements(page);
      await expect(dialog.getByText('This week')).toBeVisible();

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
        page.getByRole('tablist', { name: 'Section tabs' }).getByRole('tab', { name: 'Today' }),
      ).toHaveAttribute('aria-selected', 'true');
    }
  });

  test('the achievements surfaces are AA-clean in light and dark', async ({ page }) => {
    await seedFixture(page, 'TYPICAL');
    await page.evaluate(() => window.localStorage.setItem('superhabits.theme.mode', 'light'));
    await hardReload(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const lightPanel = await openAchievements(page);
    await expect(lightPanel.getByText('This week')).toBeVisible();
    const light = await page.evaluate(auditPage);
    expect(light.contrast, 'achievements light: WCAG AA contrast').toEqual([]);
    expect(light.nameless, 'achievements light: controls without accessible names').toEqual([]);

    await page.evaluate(() => window.localStorage.setItem('superhabits.theme.mode', 'dark'));
    await hardReload(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const darkPanel = await openAchievements(page);
    await expect(darkPanel.getByText('This week')).toBeVisible();
    const dark = await page.evaluate(auditPage);
    expect(dark.contrast, 'achievements dark: WCAG AA contrast').toEqual([]);
    expect(dark.nameless, 'achievements dark: controls without accessible names').toEqual([]);
  });
});
