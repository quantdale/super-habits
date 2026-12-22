import { test, expect, type Page } from './fixtures';
import { clearDatabase } from './helpers/db';
import { goToTab } from './helpers/navigation';

/**
 * W13 (tasks 7.1) — browser assertions for the secondary-surface grammar
 * (`SUR-08` settings value authority, `SYS-14`/`SUR-11` command center,
 * `SUR-13` milestone-first achievements).
 *
 * These assert the pinned grammar rules, not pixels (W15 owns snapshots).
 */
test.describe('W13 secondary surface grammar', () => {
  test.beforeEach(async ({ page }) => {
    page.setDefaultNavigationTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTab(page, 'overview');
    await clearDatabase(page);
    await goToTab(page, 'overview');
  });

  async function openSettings(page: Page) {
    await page
      .getByRole('button', { name: /^(Open )?settings$/i })
      .first()
      .click();
    await expect(page.getByText('Appearance', { exact: true }).first()).toBeVisible({
      timeout: 20_000,
    });
    await page.waitForTimeout(300);
    return page.locator('#sh-section-panel-settings');
  }

  test('Appearance states the theme once, not as duplicated narration rows', async ({ page }) => {
    const dialog = await openSettings(page);

    // SUR-08: the old section rendered `Current selection` AND `Current
    // behavior`, each restating the same preference with its own status pill.
    await expect(dialog.getByText('Current selection', { exact: true })).toHaveCount(0);
    await expect(dialog.getByText('Current behavior', { exact: true })).toHaveCount(0);

    // One row owns the current appearance.
    await expect(dialog.getByText('Current appearance', { exact: true })).toBeVisible();

    // And the mode is selected exactly once via the control. Fresh installs
    // match the studio, so an explicit choice moves that same single indicator
    // without duplicating rows.
    const studioPill = dialog.getByRole('button', { name: 'Studio', exact: true });
    const darkPill = dialog.getByRole('button', { name: 'Dark', exact: true });
    const lightPill = dialog.getByRole('button', { name: 'Light', exact: true });
    await expect(studioPill).toHaveAttribute('aria-pressed', 'true');
    await expect(darkPill).toHaveAttribute('aria-pressed', 'false');

    await lightPill.click();
    await expect(lightPill).toHaveAttribute('aria-pressed', 'true');
    await expect(studioPill).toHaveAttribute('aria-pressed', 'false');
    await expect(darkPill).toHaveAttribute('aria-pressed', 'false');
    await expect(dialog.getByText(/^Settings stays light/)).toBeVisible();
    await expect(dialog.getByText('Current appearance', { exact: true })).toBeVisible();

    await darkPill.click();
    await expect(darkPill).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.getByText(/^Settings stays dark/)).toBeVisible();
  });

  test('Settings explanations are collapsed until the row detail is requested', async ({
    page,
  }) => {
    const dialog = await openSettings(page);

    // A row with supporting prose exposes a labelled disclosure whose state is
    // reported, and the prose is not in the first render.
    const detail = dialog.getByRole('button', { name: 'Show details for Current appearance' });
    await expect(detail).toBeVisible();
    await expect(detail).toHaveAttribute('aria-expanded', 'false');

    await detail.click();
    await expect(
      dialog.getByRole('button', { name: 'Hide details for Current appearance' }),
    ).toHaveAttribute('aria-expanded', 'true');
  });

  test('Accessibility states the effective motion once', async ({ page }) => {
    const dialog = await openSettings(page);
    await dialog.getByText('Motion', { exact: true }).first().scrollIntoViewIfNeeded();

    await expect(dialog.getByText('Global', { exact: true })).toHaveCount(0);
    await expect(dialog.getByText('Current selection', { exact: true })).toHaveCount(0);
    await expect(dialog.getByText('Active behavior', { exact: true })).toHaveCount(0);
    await expect(dialog.getByText('Effective motion', { exact: true })).toBeVisible();
  });
});
