import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp } from './helpers/dbHarness';
import { seedSql } from './helpers/seed';
import { fillRoutineName } from './helpers/forms';
import { switchSection } from './helpers/oracles';

/**
 * V2 Workout finish celebration & reward attribution contract
 * (`EnergyArenaScreen` + `RebootFXProvider` milestone modal + Passport ledger):
 *
 *  - mid-session set checks trigger the auto rest timer only — never a finish
 *    celebration modal or `+XP` toast;
 *  - finishing a session with completed sets presents the milestone modal
 *    (`<Routine> Crushed!`, completed set count + volume summary, `Lock In Gains`)
 *    and records exactly one `workout` event in `gamification_events` keyed to
 *    the committed `workout_logs.id`;
 *  - the milestone card fits cleanly at 360px phone width with no overflow;
 *  - a failed log write shows NO celebration modal, announces the error via
 *    `role="alert"`, preserves the active live session + sets, and celebrates
 *    only after an in-app retry succeeds;
 *  - a zero-completed-set session cannot finish or trigger a celebration.
 */

const WORKOUT_PANEL = '#sh-section-panel-workout';

async function createAndLaunchRoutine(page: Page, routineName: string, exercises: string) {
  await fillRoutineName(page, routineName);
  const dialog = page.getByRole('dialog', { name: 'Create Routine' });
  await dialog
    .getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', { exact: true })
    .fill(exercises);
  await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 15_000 });
  await page
    .locator(WORKOUT_PANEL)
    .getByRole('button', { name: 'Launch Live Session', exact: true })
    .first()
    .click();
  await expect(page.locator(WORKOUT_PANEL).getByText('LIVE SESSION', { exact: true })).toBeVisible({
    timeout: 15_000,
  });
}

test.describe('Workout finish celebration (V2 milestone modal)', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'workout');
    await clearDatabase(page);
    await goToTab(page, 'workout');
  });

  test('set checks stay celebration-free; finishing shows milestone modal and awards workout XP', async ({
    page,
  }) => {
    await createAndLaunchRoutine(page, 'Celebration Day', 'Barbell Bench Press');
    const panel = page.locator(WORKOUT_PANEL);

    // Mid-session set check triggers auto rest bar only — never a milestone modal or XP toast.
    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
    await expect(panel.getByText('1/3', { exact: true })).toBeVisible();
    await expect(panel.getByText(/^REST \d\d:\d\d$/)).toBeVisible();
    await expect(page.getByText('Celebration Day Crushed!')).toHaveCount(0);
    await expect(page.getByText(/\+\d+ XP/)).toHaveCount(0);

    await panel.getByRole('button', { name: 'Skip rest timer', exact: true }).click();
    await expect(panel.getByText(/^REST \d\d:\d\d$/)).toHaveCount(0);

    await panel.getByRole('button', { name: 'Complete set 2', exact: true }).click();
    await expect(panel.getByText('2/3', { exact: true })).toBeVisible();
    await expect(page.getByText('Celebration Day Crushed!')).toHaveCount(0);

    // Finish commits the workout and triggers the milestone celebration modal.
    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await expect(page.getByText('Celebration Day Crushed!', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(/2 sets completed/)).toBeVisible();
    await expect(page.getByText(/400 kg moved/)).toBeVisible();

    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();
    await expect(page.getByText('Celebration Day Crushed!')).toHaveCount(0);
    await expect(panel.getByText('1 session this week', { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    // Settle fire-and-forget reward attribution via Passport before SQLite inspection.
    await switchSection(page, 'momentum');
    const passport = page.locator('#sh-section-panel-momentum');
    await expect(passport.getByText(/LEVEL \d+ • [1-9]\d* XP/)).toBeVisible({ timeout: 15_000 });

    const logs = await queryRows(page, 'SELECT id FROM workout_logs');
    expect(logs).toHaveLength(1);
    const logId = String(logs[0]?.id);
    const rewards = await queryRows(
      page,
      "SELECT source_key FROM gamification_events WHERE event_kind = 'workout'",
    );
    expect(rewards).toEqual([{ source_key: logId }]);
  });

  test('milestone celebration fits cleanly at 360px phone width without overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await createAndLaunchRoutine(page, 'PR Day', 'Barbell Bench Press');
    const panel = page.locator(WORKOUT_PANEL);

    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();

    const title = page.getByText('PR Day Crushed!', { exact: true });
    const cta = page.getByRole('button', { name: 'Lock In Gains', exact: true });
    await expect(title).toBeVisible({ timeout: 15_000 });
    await expect(cta).toBeVisible();

    for (const loc of [title, cta]) {
      const box = await loc.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(360);
    }

    await cta.click();
    await expect(title).toHaveCount(0);
  });

  test('a failed save shows no celebration, preserves the active session, and celebrates after retry', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const now = new Date().toISOString();
    const deadlineSeconds = await page.evaluate(() => Math.floor(Date.now() / 1000) + 15);
    await seedSql(
      page,
      `INSERT INTO workout_routines (id, name, created_at, updated_at, deleted_at)
       VALUES ('wrk_celeb_retry', 'Recovery Day', '${now}', '${now}', NULL);
       INSERT INTO routine_exercises
         (id, routine_id, name, sort_order, modality, supports_external_load, created_at, updated_at, deleted_at)
       VALUES ('ex_celeb_retry', 'wrk_celeb_retry', 'Barbell Bench Press', 0, 'weighted_strength', 1, '${now}', '${now}', NULL);
       CREATE TRIGGER e2e_fail_celeb_log_insert
       BEFORE INSERT ON workout_logs
       WHEN CAST(strftime('%s', 'now') AS INTEGER) < ${deadlineSeconds}
       BEGIN SELECT RAISE(ABORT, 'forced e2e save failure'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'workout');

    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();
    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();

    // Failed save announces error alert, never celebrates, and keeps live session intact.
    await expect(page.getByRole('alert').getByText('Workout save failed')).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText('Recovery Day Crushed!')).toHaveCount(0);
    await expect(panel.getByText('LIVE SESSION', { exact: true })).toBeVisible();
    await expect(panel.getByText('1/3', { exact: true })).toBeVisible();

    // Wait for the transient trigger window to expire in-app, then retry Finish Workout.
    await page.waitForFunction(
      (deadline) => Math.floor(Date.now() / 1000) >= deadline + 1,
      deadlineSeconds,
      { timeout: 30_000 },
    );

    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await expect(page.getByText('Recovery Day Crushed!', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();

    const logs = await queryRows(page, 'SELECT COUNT(*) AS n FROM workout_logs');
    expect(Number(logs[0]?.n)).toBe(1);
  });

  test('a zero-completed-set session cannot finish or show a celebration', async ({ page }) => {
    await createAndLaunchRoutine(page, 'Early Day', 'Barbell Bench Press');
    const panel = page.locator(WORKOUT_PANEL);

    const finishBtn = panel.getByRole('button', { name: 'Finish Workout', exact: true });
    await expect(finishBtn).toBeDisabled();
    await finishBtn.click({ force: true });

    await expect(page.getByText('Early Day Crushed!')).toHaveCount(0);
    await expect(panel.getByText('LIVE SESSION', { exact: true })).toBeVisible();

    const logs = await queryRows(page, 'SELECT COUNT(*) AS n FROM workout_logs');
    expect(Number(logs[0]?.n)).toBe(0);
  });
});
