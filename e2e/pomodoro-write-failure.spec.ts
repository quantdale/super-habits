import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { installClock } from './helpers/clock';
import { seedSql } from './helpers/seed';
import { switchSection } from './helpers/oracles';

/**
 * Tier-2 silent-write honesty: Focus (Pomodoro) writes on V2
 * (`FocusObservatoryScreen` + `SettingsPomodoroSection`).
 *
 * Sites pinned at the REAL SQLite boundary (`RAISE(ABORT)` triggers):
 *  1. Manual focus block log (`pomodoro_sessions` INSERT) — rejected write.
 *  2. Elapsed running session finish (`pomodoro_sessions` INSERT) — rejected
 *     write must preserve timer state (P06) instead of resetting to idle.
 *  3. Settings Focus defaults save (`app_meta.pomodoro_settings` INSERT) —
 *     rejected write must keep the typed draft, announce an alert, and leave
 *     the idle chronometer at the stored default.
 *  4. Invalid/empty Settings Focus defaults validation — writes nothing.
 */

const SESSION_TRIGGER = 'focus_wfail_session_insert';
const SETTINGS_TRIGGER = 'focus_wfail_settings';

function stepperInput(page: Page, label: string) {
  return page
    .getByText(label, { exact: true })
    .locator("xpath=ancestor::*[contains(@class,'mb-3')][1]//input")
    .first();
}

async function dismissFocusMilestone(page: Page) {
  const cta = page.getByRole('button', { name: 'Continue', exact: true }).first();
  await expect(cta).toBeVisible({ timeout: 15_000 });
  await cta.click();
  await expect(cta).toBeHidden({ timeout: 10_000 });
}

async function sessionRows(page: Page): Promise<Record<string, unknown>[]> {
  return queryRows(page, 'SELECT id, duration_seconds, session_type FROM pomodoro_sessions');
}

async function settingsValue(page: Page): Promise<Record<string, unknown>[]> {
  return queryRows(page, `SELECT value FROM app_meta WHERE key = 'pomodoro_settings'`);
}

test.describe('Focus write-failure honesty', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTab(page, 'pomodoro');
    await clearDatabase(page);
    await goToTab(page, 'pomodoro');
  });

  test('a rejected manual focus log announces an alert, writes nothing, then logs once on retry', async ({
    page,
  }) => {
    await seedSql(
      page,
      `CREATE TRIGGER ${SESSION_TRIGGER}
         BEFORE INSERT ON pomodoro_sessions
         BEGIN SELECT RAISE(ABORT, 'session-insert-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'pomodoro');

    const panel = page.locator('#sh-section-panel-pomodoro');
    await panel.getByRole('button', { name: 'Log 25m', exact: true }).click();

    // (a) Visible alert toast; no false celebration modal; 0m logged today unchanged.
    await expect(page.getByRole('alert').getByText('Focus log failed')).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText('25 minutes logged', { exact: true })).toHaveCount(0);
    await expect(panel.getByText('0m logged today', { exact: true })).toBeVisible();

    // (b) Durable truth unchanged: 0 sessions, 0 outbox intents, 0 rewards.
    expect(await sessionRows(page)).toEqual([]);
    expect(
      await queryRows(
        page,
        `SELECT COUNT(*) AS n FROM sync_outbox WHERE entity = 'pomodoro_sessions'`,
      ),
    ).toEqual([{ n: 0 }]);
    expect(await queryRows(page, `SELECT COUNT(*) AS n FROM gamification_events`)).toEqual([
      { n: 0 },
    ]);

    // (c) Retry after dropping the trigger commits exactly once.
    await runSql(page, `DROP TRIGGER ${SESSION_TRIGGER};`);
    await returnToApp(page);
    await goToTab(page, 'pomodoro');

    await panel.getByRole('button', { name: 'Log 25m', exact: true }).click();
    await expect(page.getByText('25 minutes logged', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await dismissFocusMilestone(page);
    await expect(panel.getByText('25m logged today', { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    const afterRetry = await sessionRows(page);
    expect(afterRetry).toHaveLength(1);
    expect(Number(afterRetry[0]?.duration_seconds)).toBe(1500);
    expect(
      await queryRows(page, `SELECT operation FROM sync_outbox WHERE entity = 'pomodoro_sessions'`),
    ).toEqual([{ operation: 'create' }]);
    await returnToApp(page);
  });

  test('a rejected Finish on an active session preserves elapsed timer state instead of resetting (P06)', async ({
    page,
  }) => {
    await seedSql(
      page,
      `CREATE TRIGGER ${SESSION_TRIGGER}
         BEFORE INSERT ON pomodoro_sessions
         BEGIN SELECT RAISE(ABORT, 'session-finish-blocked'); END;`,
    );
    await returnToApp(page);
    await installClock(page);
    await goToTab(page, 'pomodoro');

    const panel = page.locator('#sh-section-panel-pomodoro');
    await panel.getByRole('button', { name: 'Presets', exact: true }).click();
    await panel.getByRole('button', { name: '15 min', exact: true }).click();
    await panel.getByRole('button', { name: 'Start', exact: true }).click();
    await expect(panel.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
    await page.clock.fastForward(5 * 60 * 1000);
    await panel.getByRole('button', { name: 'Pause', exact: true }).click();
    const pausedAt = panel.getByText(/^Paused, (10:00|09:5\d) left$/);
    await expect(pausedAt).toBeVisible({ timeout: 5_000 });
    const frozen = (await pausedAt.textContent()) ?? '';

    await panel.getByRole('button', { name: 'Finish', exact: true }).click();

    // (a) Alert is shown, and (b) elapsed session state is preserved (NOT reset to 15:00).
    await expect(page.getByRole('alert').getByText('Focus log failed')).toBeVisible({
      timeout: 10_000,
    });
    await expect(panel.getByText(frozen, { exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Finish', exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();

    expect(await sessionRows(page)).toEqual([]);

    // (c) The unlogged session outlives a reload, so Retry finishes that same
    // work instead of asking the user to log a substitute block.
    await runSql(page, `DROP TRIGGER ${SESSION_TRIGGER};`);
    await returnToApp(page);
    await goToTab(page, 'pomodoro');
    await expect(panel.getByText(frozen, { exact: true })).toBeVisible();
    await panel.getByRole('button', { name: 'Finish', exact: true }).click();
    await dismissFocusMilestone(page);

    const afterRetry = await sessionRows(page);
    expect(afterRetry).toHaveLength(1);
    expect(Number(afterRetry[0]?.duration_seconds)).toBeGreaterThanOrEqual(300);
    expect(Number(afterRetry[0]?.duration_seconds)).toBeLessThan(310);
    await returnToApp(page);
  });

  test('a rejected Settings Focus defaults save keeps the draft and stored dial, then applies on retry', async ({
    page,
  }) => {
    await seedSql(
      page,
      `CREATE TRIGGER ${SETTINGS_TRIGGER}
         BEFORE INSERT ON app_meta
         WHEN NEW.key = 'pomodoro_settings'
         BEGIN SELECT RAISE(ABORT, 'settings-write-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'pomodoro');

    const panel = page.locator('#sh-section-panel-pomodoro');
    await expect(panel.getByText('25:00', { exact: true })).toBeVisible();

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

    const focusInput = stepperInput(page, 'Focus minutes');
    await focusInput.fill('40');
    await page.getByRole('button', { name: 'Save timer defaults', exact: true }).click();

    // (a) Failure alert visible, typed draft preserved; (b) Focus dial & DB stay at default.
    await expect(
      page.getByText('Unable to save timer defaults right now.', { exact: true }),
    ).toBeVisible({ timeout: 10_000 });
    await expect(focusInput).toHaveValue('40');
    await page.getByRole('button', { name: 'Close settings', exact: true }).click();
    await switchSection(page, 'pomodoro');
    await expect(panel.getByText('25:00', { exact: true })).toBeVisible();
    expect(await settingsValue(page)).toEqual([]);

    // (c) Retry once trigger is removed persists and updates the idle dial.
    await runSql(page, `DROP TRIGGER ${SETTINGS_TRIGGER};`);
    await returnToApp(page);
    await goToTab(page, 'pomodoro');
    await page
      .getByRole('button', { name: /^(Open )?settings$/i })
      .first()
      .click();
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
    await expect(panel.getByText('40:00', { exact: true })).toBeVisible({ timeout: 15_000 });

    const storedAfterRetry = await settingsValue(page);
    expect(storedAfterRetry).toHaveLength(1);
    expect(JSON.parse(String(storedAfterRetry[0]?.value))).toMatchObject({
      focusMinutes: 40,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      sessionsBeforeLongBreak: 4,
    });
    await returnToApp(page);
  });

  test('empty Focus minutes in Settings is rejected with a validation alert and writes nothing', async ({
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

    await stepperInput(page, 'Focus minutes').fill('');
    await page.getByRole('button', { name: 'Save timer defaults', exact: true }).click();
    await expect(page.getByRole('alert').first()).toBeVisible({ timeout: 10_000 });
    expect(await settingsValue(page)).toEqual([]);
  });
});
