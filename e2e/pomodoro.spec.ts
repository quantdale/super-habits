import { test, expect, type Page } from './fixtures';
import { goToTab, openNewTodoModal, submitTodoModal } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp } from './helpers/dbHarness';
import { installClock } from './helpers/clock';
import { rapidPress } from './helpers/gestures';
import { switchSection } from './helpers/oracles';

async function dismissFocusMilestone(page: Page) {
  const cta = page.getByRole('button', { name: 'Continue', exact: true }).first();
  await expect(cta).toBeVisible({ timeout: 15_000 });
  await cta.click();
  await expect(cta).toBeHidden({ timeout: 10_000 });
}

function stepperInput(page: Page, label: string) {
  return page
    .getByText(label, { exact: true })
    .locator("xpath=ancestor::*[contains(@class,'mb-3')][1]//input")
    .first();
}

async function unloadIsGuarded(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
}

test.describe('Pomodoro', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'pomodoro');
    await clearDatabase(page);
    await goToTab(page, 'pomodoro');
  });

  test('shows idle chronometer and empty recent focus log on first load', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-pomodoro');
    await expect(panel.getByText('Focus Chronometer', { exact: true })).toBeVisible();
    await expect(panel.getByText('READY TO FOCUS', { exact: true })).toBeVisible();
    await expect(panel.getByText('0m logged today', { exact: true })).toBeVisible();
    await expect(panel.getByText('25:00', { exact: true })).toBeVisible();
    await expect(panel.getByText('25 MIN SESSION', { exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Engage Focus', exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Log 25m', exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Reset focus timer', exact: true })).toHaveCount(
      0,
    );
    await expect(
      panel.getByText('Complete your first focus block to start your session timeline.'),
    ).toBeVisible();
  });

  test('selects presets and adjusts duration with -5m/+5m steppers', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-pomodoro');
    await expect(panel.getByRole('button', { name: '25m Deep', exact: true })).toBeVisible();
    await expect(panel.getByText('25:00', { exact: true })).toBeVisible();

    await panel.getByRole('button', { name: '15m Sprint', exact: true }).click();
    await expect(panel.getByText('15:00', { exact: true })).toBeVisible();
    await expect(panel.getByText('15 MIN SESSION', { exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Log 15m', exact: true })).toBeVisible();

    await panel.getByRole('button', { name: 'Increase focus duration by 5 minutes' }).click();
    await expect(panel.getByText('20:00', { exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Log 20m', exact: true })).toBeVisible();

    await panel.getByRole('button', { name: 'Decrease focus duration by 5 minutes' }).click();
    await expect(panel.getByText('15:00', { exact: true })).toBeVisible();

    await panel.getByRole('button', { name: '50m Flow', exact: true }).click();
    await expect(panel.getByText('50:00', { exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Log 50m', exact: true })).toBeVisible();
  });

  test('starts, pauses, resumes, and resets timer without logging a row', async ({ page }) => {
    await installClock(page);
    const panel = page.locator('#sh-section-panel-pomodoro');

    await panel.getByRole('button', { name: 'Engage Focus', exact: true }).click();
    await expect(panel.getByText('CHRONOMETER RUNNING', { exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Pause Flow', exact: true })).toBeVisible();
    // Steppers hide while running.
    await expect(
      panel.getByRole('button', { name: 'Increase focus duration by 5 minutes' }),
    ).toHaveCount(0);

    // Advance 90 seconds and verify live countdown + unsaved-draft protection.
    await page.clock.fastForward(90_000);
    await expect(panel.getByText('23:30', { exact: true })).toBeVisible({ timeout: 5_000 });
    await expect(panel.getByRole('button', { name: 'Finish (2m)', exact: true })).toBeVisible();
    await expect(
      panel.getByRole('button', { name: 'Reset focus timer', exact: true }),
    ).toBeVisible();
    await expect.poll(() => unloadIsGuarded(page)).toBe(true);

    // Pause freezes the clock.
    await panel.getByRole('button', { name: 'Pause Flow', exact: true }).click();
    await expect(panel.getByText('PAUSED', { exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Resume Flow', exact: true })).toBeVisible();
    await page.clock.fastForward(60_000);
    await expect(panel.getByText('23:30', { exact: true })).toBeVisible();

    // Resume continues from the frozen remaining time.
    await panel.getByRole('button', { name: 'Resume Flow', exact: true }).click();
    await expect(panel.getByText('CHRONOMETER RUNNING', { exact: true })).toBeVisible();
    await page.clock.fastForward(30_000);
    await expect(panel.getByText('23:00', { exact: true })).toBeVisible({ timeout: 5_000 });

    // Reset returns to idle without writing any session row and clears the unload guard.
    await panel.getByRole('button', { name: 'Reset focus timer', exact: true }).click();
    await expect(panel.getByText('READY TO FOCUS', { exact: true })).toBeVisible();
    await expect(panel.getByText('25:00', { exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Engage Focus', exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Log 25m', exact: true })).toBeVisible();
    await expect.poll(() => unloadIsGuarded(page)).toBe(false);

    const rows = await queryRows(page, 'SELECT COUNT(*) AS n FROM pomodoro_sessions');
    expect(Number(rows[0]?.n ?? -1)).toBe(0);
  });

  test('manual block log persists to SQLite, updates recent log, and survives reload', async ({
    page,
  }) => {
    const panel = page.locator('#sh-section-panel-pomodoro');
    await panel.getByRole('button', { name: 'Log 25m', exact: true }).click();

    await expect(page.getByText('25 Minutes of Pure Flow', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await dismissFocusMilestone(page);

    await expect(panel.getByText('25m logged today', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(panel.getByText('Deep Focus Sprint', { exact: true })).toBeVisible();

    await page.reload({ waitUntil: 'load' });
    await goToTab(page, 'pomodoro');
    await expect(panel.getByText('25m logged today', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(panel.getByText('Deep Focus Sprint', { exact: true })).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT duration_seconds, session_type FROM pomodoro_sessions`,
    );
    expect(rows).toEqual([{ duration_seconds: 1500, session_type: 'focus' }]);
    const intents = await queryRows(
      page,
      `SELECT operation FROM sync_outbox WHERE entity = 'pomodoro_sessions'`,
    );
    expect(intents).toEqual([{ operation: 'create' }]);
  });

  test('running past the countdown enters flow overshoot and Finish logs elapsed time', async ({
    page,
  }) => {
    await installClock(page);
    const panel = page.locator('#sh-section-panel-pomodoro');

    await panel.getByRole('button', { name: '5m Reset', exact: true }).click();
    await panel.getByRole('button', { name: 'Engage Focus', exact: true }).click();
    await page.clock.fastForward(5 * 60 * 1000 + 30_000);

    await expect(panel.getByText('FLOW OVERSHOOT', { exact: true })).toBeVisible({
      timeout: 5_000,
    });
    await expect(panel.getByText('+00:30', { exact: true })).toBeVisible();
    await expect(panel.getByText('BONUS FLOW TIME', { exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Finish (6m)', exact: true })).toBeVisible();

    await panel.getByRole('button', { name: 'Finish (6m)', exact: true }).click();
    await expect(page.getByText('6 Minutes of Pure Flow', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await dismissFocusMilestone(page);

    await expect(panel.getByText('READY TO FOCUS', { exact: true })).toBeVisible();
    await expect(panel.getByText('05:00', { exact: true })).toBeVisible();
    await expect(panel.getByText('6m logged today', { exact: true })).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT duration_seconds, session_type FROM pomodoro_sessions`,
    );
    expect(rows).toEqual([{ duration_seconds: 330, session_type: 'focus' }]);
  });

  test('pinning an open task links it to the logged focus session and history', async ({
    page,
  }) => {
    await goToTab(page, 'todos');
    await openNewTodoModal(page);
    await page.getByPlaceholder(/Add a task/i).fill('Write report');
    await submitTodoModal(page, { waitForClose: true });

    await switchSection(page, 'pomodoro');
    const panel = page.locator('#sh-section-panel-pomodoro');
    await expect(panel.getByText('Open Creative Flow', { exact: true })).toBeVisible();
    await panel.getByRole('button', { name: 'Write report', exact: true }).click();
    await expect(panel.getByRole('button', { name: 'Unpin task', exact: true })).toBeVisible();

    await panel.getByRole('button', { name: 'Log 25m', exact: true }).click();
    await dismissFocusMilestone(page);

    await expect(panel.getByText('25m logged today', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(panel.getByText('Write report', { exact: true }).first()).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT linked_todo_id, linked_todo_title, duration_seconds FROM pomodoro_sessions`,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.linked_todo_title).toBe('Write report');
    expect(typeof rows[0]?.linked_todo_id).toBe('string');
    expect(Number(rows[0]?.duration_seconds)).toBe(1500);
  });

  test('running focus session survives switching tabs and returning to Focus', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-pomodoro');
    await panel.getByRole('button', { name: 'Engage Focus', exact: true }).click();
    await expect(panel.getByText('CHRONOMETER RUNNING', { exact: true })).toBeVisible();

    await switchSection(page, 'todos');
    await expect(page.locator('#sh-section-panel-todos')).toBeVisible();

    await switchSection(page, 'pomodoro');
    await expect(panel.getByText('CHRONOMETER RUNNING', { exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Pause Flow', exact: true })).toBeVisible();
  });

  test('rapidly double-pressing Log writes exactly one focus session', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-pomodoro');
    const logBtn = panel.getByRole('button', { name: 'Log 25m', exact: true });
    await rapidPress(logBtn, 2);

    await dismissFocusMilestone(page);
    await expect(panel.getByText('25m logged today', { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    const rows = await queryRows(page, 'SELECT COUNT(*) AS n FROM pomodoro_sessions');
    expect(Number(rows[0]?.n ?? -1)).toBe(1);
  });

  test('changing Focus defaults in Settings persists through app_meta and updates idle dial', async ({
    page,
  }) => {
    await page
      .getByRole('button', { name: /^(Open )?settings$/i })
      .first()
      .click();
    const heading = page.getByText('Focus defaults', { exact: true });
    await expect(heading).toBeVisible({ timeout: 15_000 });
    await heading.scrollIntoViewIfNeeded();
    await expect(
      page.getByText(
        '25m focus, 5m short break, 15m long break, long break every 4 focus sessions.',
        { exact: true },
      ),
    ).toBeVisible({ timeout: 15_000 });

    await stepperInput(page, 'Focus minutes').fill('40');
    await page.getByRole('button', { name: 'Save timer defaults', exact: true }).click();
    await expect(
      page.getByText(
        '40m focus, 5m short break, 15m long break, long break every 4 focus sessions.',
        { exact: true },
      ),
    ).toBeVisible({ timeout: 15_000 });

    await page.getByRole('button', { name: 'Close settings', exact: true }).click();
    await switchSection(page, 'pomodoro');
    const panel = page.locator('#sh-section-panel-pomodoro');
    await expect(panel.getByText('40:00', { exact: true })).toBeVisible({ timeout: 15_000 });

    const rows = await queryRows(
      page,
      `SELECT value FROM app_meta WHERE key = 'pomodoro_settings'`,
    );
    expect(rows).toHaveLength(1);
    expect(JSON.parse(String(rows[0]?.value))).toMatchObject({ focusMinutes: 40 });

    await returnToApp(page);
    await goToTab(page, 'pomodoro');
    await expect(panel.getByText('40:00', { exact: true })).toBeVisible({ timeout: 15_000 });
  });

  test('primary running controls do not clip at 360px viewport', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const panel = page.locator('#sh-section-panel-pomodoro');
    await panel.getByRole('button', { name: 'Engage Focus', exact: true }).click();
    await expect(panel.getByRole('button', { name: 'Pause Flow', exact: true })).toBeVisible({
      timeout: 5_000,
    });

    for (const name of ['Pause Flow', 'Finish (1m)']) {
      const control = panel.getByRole('button', { name, exact: true });
      await expect(control).toBeVisible();
      const box = await control.boundingBox();
      expect(box, `${name} box`).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(360);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
  });
});
