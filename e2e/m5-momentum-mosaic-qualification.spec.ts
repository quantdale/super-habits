import { expect, test, type Page } from '@playwright/test';
import { clearDatabase } from './helpers/db';
import { fillRoutineName } from './helpers/forms';
import { openNewTodoModal, sectionRail, sectionTab, submitTodoModal } from './helpers/navigation';

/**
 * Milestone M5 — Momentum Mosaic Strengthened Qualification Suite (Amendment #7).
 *
 * Covers:
 * 1. Direct `#hash` deep-link startup, browser Back/Forward, and OPFS SQLite safety.
 * 2. Active Focus & Workout cross-module navigation, `ActiveSessionMiniBar`
 *    pause/resume/return, simultaneous Focus + Workout sessions, and reload restoration.
 * 3. Responsive & theme matrix across `320px`, `360px`, `390px`, `430px`, `768px`,
 *    and `1440px` in Dark & Light modes plus `reducedMotion: 'reduce'`.
 * 4. AI Assistant starter-suggestion prefill-only behavior (zero auto-submit / zero AI requests).
 * 5. Saved theme preference persistence across reload.
 */

function attachErrorCollector(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`console.error: ${msg.text()}`);
    }
  });
  return errors;
}

test.describe('M5 Momentum Mosaic Strengthened Qualification (Amendment #7)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await clearDatabase(page);
  });

  test('supports direct #hash deep-link startup, browser Back/Forward, and OPFS persistence', async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);

    // 1. Direct deep-link startup to To Do (/#todos)
    await page.goto('/#todos', { waitUntil: 'domcontentloaded' });
    await expect(sectionTab(page, 'To Do')).toHaveAttribute('aria-selected', 'true');

    // Create a persistent task via the To Do composer
    const taskTitle = 'M5 deep-link persistence task';
    await openNewTodoModal(page);
    const dialog = page.getByRole('dialog');
    const titleInput = dialog.getByPlaceholder('Add a task...', { exact: true });
    await titleInput.waitFor({ state: 'visible', timeout: 10_000 });
    await titleInput.fill(taskTitle);
    await submitTodoModal(page, { waitForClose: true });
    await expect(page.getByText(taskTitle).first()).toBeVisible({ timeout: 10_000 });

    // 2. Navigate across core + supporting destinations and verify hash updates
    await sectionTab(page, 'Habits').click();
    await expect(sectionTab(page, 'Habits')).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('#habits');

    await sectionTab(page, 'Focus').click();
    await expect(sectionTab(page, 'Focus')).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('#pomodoro');

    // Navigate to supporting pages (Settings)
    await page.getByRole('button', { name: 'Settings' }).first().click();
    await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('#settings');

    // 3. Browser Back & Forward navigation
    await page.goBack();
    await expect(sectionTab(page, 'Focus')).toHaveAttribute('aria-selected', 'true', {
      timeout: 10_000,
    });
    await page.goBack();
    await expect(sectionTab(page, 'Habits')).toHaveAttribute('aria-selected', 'true', {
      timeout: 10_000,
    });
    await page.goForward();
    await expect(sectionTab(page, 'Focus')).toHaveAttribute('aria-selected', 'true', {
      timeout: 10_000,
    });

    // 4. Reload directly at /#todos and verify OPFS SQLite data survived intact
    await page.goto('/#todos', { waitUntil: 'domcontentloaded' });
    await expect(sectionTab(page, 'To Do')).toHaveAttribute('aria-selected', 'true', {
      timeout: 10_000,
    });
    await expect(page.getByText(taskTitle).first()).toBeVisible({ timeout: 10_000 });

    expect(errors).toEqual([]);
  });

  test('preserves active Focus and Workout sessions across modules, simultaneously, and across reload', async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);

    // 1. Start a canonical Focus session
    await page.goto('/#pomodoro', { waitUntil: 'domcontentloaded' });
    await expect(sectionTab(page, 'Focus')).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('button', { name: 'Start focus' }).first().click();
    await expect(page.getByRole('button', { name: /^Pause$/i }).first()).toBeVisible({
      timeout: 10_000,
    });

    // 2. Navigate to Today and verify Focus ActiveSessionMiniBar + Pause/Resume controls
    await sectionTab(page, 'Today').click();
    const focusMini = page.getByRole('button', { name: /Return to active Focus session:/i });
    await expect(focusMini).toBeVisible({ timeout: 10_000 });

    await page.getByRole('button', { name: 'Pause focus session' }).click();
    await expect(page.getByRole('button', { name: 'Resume focus session' })).toBeVisible({
      timeout: 10_000,
    });
    await page.getByRole('button', { name: 'Resume focus session' }).click();
    await expect(page.getByRole('button', { name: 'Pause focus session' })).toBeVisible({
      timeout: 10_000,
    });

    // 3. Navigate to Workout, create a routine, and start an active workout while Focus is running
    await sectionTab(page, 'Workout').click();
    await expect(sectionTab(page, 'Workout')).toHaveAttribute('aria-selected', 'true');
    await expect(focusMini).toBeVisible({ timeout: 10_000 });

    await fillRoutineName(page, 'M5 Push');
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('M5 Push', { exact: true }).first()).toBeVisible();
    await page.getByText('M5 Push', { exact: true }).first().click();
    const builder = page.getByRole('dialog');
    await builder.getByPlaceholder(/e\.g\. Rows, Curls, Push-ups/i).fill('Bench Press');
    await builder.getByText('Add', { exact: true }).click({ force: true });
    await builder.getByText('Start workout', { exact: true }).click();
    await expect(page.getByText('Set 1 of 1')).toBeVisible({ timeout: 10_000 });
    // Recording a measurement + pressing Start persists the canonical durable workout draft
    await page.getByRole('textbox', { name: 'Weight' }).fill('80');
    await page.getByText('Start', { exact: true }).first().click();
    await page.waitForTimeout(300);

    // 4. Navigate to To Do — BOTH Focus and Workout mini-bars must be visible simultaneously
    await sectionTab(page, 'To Do').click();
    await expect(focusMini).toBeVisible({ timeout: 10_000 });
    const workoutMini = page.getByRole('button', { name: /Return to active workout/i });
    await expect(workoutMini).toBeVisible({ timeout: 10_000 });

    // 5. Reload page and verify BOTH active sessions restore automatically
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(sectionTab(page, 'To Do')).toHaveAttribute('aria-selected', 'true', {
      timeout: 10_000,
    });
    await expect(focusMini).toBeVisible({ timeout: 10_000 });
    await expect(workoutMini).toBeVisible({ timeout: 10_000 });

    // Tapping Focus mini-bar returns directly to Focus
    await focusMini.click();
    await expect(sectionTab(page, 'Focus')).toHaveAttribute('aria-selected', 'true');

    expect(errors).toEqual([]);
  });

  test('maintains zero horizontal overflow and zero errors across 320px-1440px, Dark/Light, and reduced motion', async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });

    // Fresh install defaults to Dark Momentum Mosaic
    await page.goto('/#overview', { waitUntil: 'domcontentloaded' });
    await expect(sectionRail(page)).toBeVisible({ timeout: 10_000 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
      .toBe('dark');

    const viewports = [
      { width: 320, height: 640 },
      { width: 360, height: 780 },
      { width: 390, height: 844 },
      { width: 430, height: 932 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ];
    const hashes = [
      '#overview',
      '#todos',
      '#habits',
      '#pomodoro',
      '#workout',
      '#calories',
      '#settings',
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const hash of hashes) {
        await page.evaluate((h) => {
          window.location.hash = h;
        }, hash);
        await page.waitForTimeout(150);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(
          overflow,
          `Horizontal overflow at ${vp.width}x${vp.height} on ${hash} (dark)`,
        ).toBeLessThanOrEqual(1);
      }
    }

    // Switch to Light theme via Settings, confirm persistence across reload, and check 320px + 1440px Light
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#settings', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Light', exact: true }).first().click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
      .toBe('light');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
      .toBe('light');

    for (const vp of [
      { width: 320, height: 640 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/#overview', { waitUntil: 'domcontentloaded' });
      await expect(sectionRail(page)).toBeVisible({ timeout: 10_000 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(
        overflow,
        `Horizontal overflow at ${vp.width}x${vp.height} on #overview (light)`,
      ).toBeLessThanOrEqual(1);
    }

    expect(errors).toEqual([]);
  });

  test('AI Assistant starter suggestions strictly prefill the composer without auto-submitting or firing network requests', async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);
    const aiRequests: string[] = [];

    await page.route('**/*', (route) => {
      const url = route.request().url();
      const isExternal =
        !url.startsWith('http://localhost') &&
        !url.startsWith('http://127.0.0.1') &&
        !url.startsWith('data:') &&
        !url.startsWith('blob:');
      if (isExternal) {
        aiRequests.push(url);
      }
      return route.continue();
    });

    // Configure a mock BYOM provider profile in Settings so the Assistant composer is enabled
    await page.goto('/#settings', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Add provider profile' }).click();
    await page.getByPlaceholder('e.g. OpenAI').fill('M5 Prefill Guard');
    await page.getByPlaceholder('https://api.openai.com/v1').fill('https://mock-ai.invalid/v1');
    await page.getByPlaceholder('gpt-4o-mini').fill('gpt-4o-mini');
    await page.getByPlaceholder('sk-...').fill('sk-test-prefill-only');
    await page.getByRole('button', { name: 'Save profile' }).click();

    // Navigate to Assistant page
    await page.goto('/#assistant', { waitUntil: 'domcontentloaded' });
    const starterBtn = page.getByRole('button', { name: 'Plan my day' });
    await expect(starterBtn).toBeVisible({ timeout: 10_000 });

    // Tap starter suggestion — MUST prefill composer, MUST NOT auto-submit
    await starterBtn.click();
    const composer = page.getByLabel('Message assistant');
    await expect(composer).toHaveValue('Plan my day');
    // Empty-state heading remains visible (no message was sent)
    await expect(page.getByText('How can I help today?')).toBeVisible();
    // User can edit the prefilled text freely
    await composer.fill('Plan my day around a 5pm workout');
    await expect(composer).toHaveValue('Plan my day around a 5pm workout');

    // Zero outbound AI requests fired
    expect(aiRequests).toEqual([]);
    expect(errors).toEqual([]);
  });
});
