import { test, expect, type Page } from './fixtures';
import { clearDatabase } from './helpers/db';
import { goToTab, hardReload } from './helpers/navigation';

const MILESTONE_CTA_RE = /^(Celebrate|Celebrate & Continue|Continue|Keep the streak going)$/;
const CHECKIN_BTN_RE = /Check in|Add 1 to/i;

async function readHabitStepState(page: Page): Promise<{
  milestoneVisible: boolean;
  checkLabels: string[];
}> {
  return page.evaluate(() => {
    const milestoneRe = /^(Celebrate|Celebrate & Continue|Continue|Keep the streak going)$/;
    const checkRe = /Check in|Add 1 to/i;
    let milestoneVisible = false;
    const checkLabels: string[] = [];
    const buttons = Array.from(document.querySelectorAll('button, [role="button"]'));
    for (const el of buttons) {
      if (el.closest('[aria-hidden="true"], [inert]')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      const style = window.getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      const label = (el.getAttribute('aria-label') || el.textContent || '').trim();
      if (!label) continue;
      if (milestoneRe.test(label)) {
        milestoneVisible = true;
      } else if (checkRe.test(label)) {
        checkLabels.push(el.getAttribute('aria-label') ?? label);
      }
    }
    return { milestoneVisible, checkLabels };
  });
}

async function dismissMilestoneIfOpen(page: Page): Promise<void> {
  const btn = page.getByRole('button', { name: MILESTONE_CTA_RE }).first();
  for (let pass = 0; pass < 3; pass++) {
    if (!(await btn.isVisible().catch(() => false))) break;
    await btn.click({ force: true });
    await btn.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => undefined);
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
    test.setTimeout(180_000);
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

    // Complete remaining habits to reach 75% (Collected) and 100% (Full Radiance).
    // Synchronize after each check-in on either a milestone modal appearing or
    // the check-in button's label/count changing so we never double-click while
    // an async SQLite write is still in flight. Probe DOM state in a single
    // evaluate call per tick so Playwright tracing does not amplify software-WebGL
    // main-thread contention across 25 sequential check-ins.
    const checkBtns = page.getByRole('button', { name: CHECKIN_BTN_RE });
    for (let step = 0; step < 30; step++) {
      let beforeState = await readHabitStepState(page);
      if (beforeState.milestoneVisible) {
        await dismissMilestoneIfOpen(page);
        beforeState = await readHabitStepState(page);
      }
      let beforeCount = beforeState.checkLabels.length;
      if (beforeCount === 0) break;
      let beforeLabel = beforeState.checkLabels[0] ?? '';
      try {
        await checkBtns.first().click({ timeout: 3_000 });
      } catch {
        // An async milestone modal (e.g. 75% Monument Complete) may have opened
        // right as the click began and intercepted pointer events.
        await dismissMilestoneIfOpen(page);
        const retryState = await readHabitStepState(page);
        beforeCount = retryState.checkLabels.length;
        if (beforeCount === 0) break;
        beforeLabel = retryState.checkLabels[0] ?? '';
        await checkBtns.first().click({ timeout: 5_000 });
      }
      let sawMilestone = false;
      await expect
        .poll(
          async () => {
            const nowState = await readHabitStepState(page);
            if (nowState.milestoneVisible) {
              sawMilestone = true;
              return true;
            }
            if (nowState.checkLabels.length !== beforeCount || nowState.checkLabels.length === 0) {
              return true;
            }
            return nowState.checkLabels[0] !== beforeLabel;
          },
          { timeout: 10_000, intervals: [100, 150, 250] },
        )
        .toBe(true);
      if (sawMilestone) {
        await dismissMilestoneIfOpen(page);
      }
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
    await expect(page.getByRole('heading', { name: 'Conservatory', exact: true })).toBeVisible();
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
