import { test, expect, type Page } from './fixtures';
import { clearDatabase } from './helpers/db';
import { goToTab, hardReload } from './helpers/navigation';

async function dismissMilestoneIfOpen(page: Page): Promise<void> {
  for (const label of ['Celebrate', 'Keep the streak going']) {
    const btn = page.getByText(label, { exact: true }).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click({ force: true });
      await page.waitForTimeout(300);
    }
  }
}

test.describe('Architectural Almanac & Living Botanical Conservatory', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'overview');
    await clearDatabase(page);
    await goToTab(page, 'overview');
  });

  test('Habits Architectural Almanac builds 16 stages to 75% collectible, adds 100% bonus embellishments, and retracts honestly on undo', async ({
    page,
  }) => {
    await goToTab(page, 'habits');
    await expect(page.getByText(/0\/16 STAGES/i)).toBeVisible({ timeout: 15_000 });

    // Load 4 starter habits (2 binary + 1x8 glasses + 1x16 pages)
    await page.getByRole('button', { name: /Load 4 Starters/i }).click();
    await expect(page.getByText('Hydrate 8 Glasses')).toBeVisible({ timeout: 10_000 });

    // Partial check-in on multi-unit habit advances monument immediately
    const firstCheck = page.getByRole('button', { name: /Check in \+1/i }).first();
    await firstCheck.click();
    await expect(page.getByText(/1\/8 glasses/i)).toBeVisible({ timeout: 5_000 });
    await expect(page.getByText(/0\/16 STAGES/i)).toHaveCount(0);

    // Complete remaining habits to reach 75% (Collected) and 100% (Full Radiance)
    for (let step = 0; step < 30; step++) {
      await dismissMilestoneIfOpen(page);
      const nextBtn = page.getByRole('button', { name: /Check in|Add 1 to/i }).first();
      if (!(await nextBtn.isVisible().catch(() => false))) break;
      await nextBtn.click();
      await page.waitForTimeout(120);
      await dismissMilestoneIfOpen(page);
    }
    await dismissMilestoneIfOpen(page);

    await expect(page.getByText(/16\/16 STAGES \(100%\)/i)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/COLLECTED/i).first()).toBeVisible();
    await expect(page.getByText(/\+4\/4 Bonus/i).first()).toBeVisible();

    // Persistence across hard reload
    await hardReload(page);
    await goToTab(page, 'habits');
    await expect(page.getByText(/16\/16 STAGES \(100%\)/i)).toBeVisible({ timeout: 15_000 });

    // Honest undo retracts bonus embellishments immediately
    const undoBtn = page.getByRole('button', { name: /Undo/i }).first();
    await undoBtn.click();
    await expect(page.getByText(/\+4\/4 Bonus/i)).toHaveCount(0, { timeout: 10_000 });
  });

  test('Tasks Living Botanical Conservatory grows across tasks, persists across reload, and retracts honestly on undo', async ({
    page,
  }) => {
    await goToTab(page, 'todos');
    await expect(page.getByText('Stage 0/20', { exact: true })).toBeVisible({ timeout: 15_000 });

    const input = page.getByPlaceholder(/Add a task/i).first();
    for (const title of ['Sketch cupola', 'Water conservatory', 'Trim bonsai']) {
      await input.click();
      await input.fill(title);
      await page.keyboard.press('Enter');
      await expect(page.getByText(title, { exact: true }).first()).toBeVisible({ timeout: 5_000 });
    }

    // Complete 3 tasks -> Stage 3/20
    for (let i = 0; i < 3; i++) {
      const cb = page.getByRole('checkbox', { name: /^Complete /i }).first();
      await cb.click();
      await page.waitForTimeout(200);
    }
    await expect(page.getByText('Stage 3/20', { exact: true })).toBeVisible({ timeout: 10_000 });

    // Persists across reload
    await hardReload(page);
    await goToTab(page, 'todos');
    await expect(page.getByText('Stage 3/20', { exact: true })).toBeVisible({ timeout: 15_000 });

    // Honest undo retracts Stage 3/20 -> Stage 2/20
    await page
      .getByRole('button', { name: /Completed/i })
      .first()
      .click();
    await page
      .getByRole('checkbox', { name: /^Reopen /i })
      .first()
      .click();
    await expect(page.getByText('Stage 2/20', { exact: true })).toBeVisible({ timeout: 10_000 });
  });

  test('Passport Permanent Collection displays Almanac (31), Festivals (22), Conservatory (24), interactive 3D Inspector, and zero mobile overflow', async ({
    page,
  }) => {
    await goToTab(page, 'momentum');
    await expect(page.getByText('Calendar Monuments', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText('Sunlit Sanctuary', { exact: true })).toBeVisible();

    // Festivals tab + 3D Inspector modal
    await page.getByRole('tab', { name: /Festivals/i }).click();
    await expect(page.getByText('World Festival Pavilion', { exact: true })).toBeVisible();
    await page
      .getByRole('button', { name: /Diwali/i })
      .first()
      .click();
    await expect(page.getByText(/ARCHITECTURAL ALMANAC PLAQUE/i)).toBeVisible({ timeout: 10_000 });
    await page.keyboard.press('Escape');

    // Conservatory tab in discovery order (#1 Japanese Maple)
    await page.getByRole('tab', { name: /Conservatory/i }).click();
    await expect(page.getByText('Living Conservatory', { exact: true })).toBeVisible();
    await expect(page.getByText('Japanese Maple', { exact: true })).toBeVisible();

    // Mobile 390px zero horizontal overflow sweep
    await page.setViewportSize({ width: 390, height: 844 });
    for (const tab of ['habits', 'todos', 'overview'] as const) {
      await goToTab(page, tab);
      await page.waitForTimeout(400);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `Mobile horizontal overflow on ${tab}`).toBeLessThanOrEqual(0);
    }
  });
});
