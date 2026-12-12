import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { fillRoutineName } from './helpers/forms';
import { ACTIVE_SECTION_SELECTOR } from './helpers/oracles';
import {
  clickSwipeDeleteAction,
  rapidPress,
  swipeLeftRevealWorkoutRoutineRow,
} from './helpers/gestures';

/** W9.1: history and insights sit behind one collapsed disclosure. */
async function openWorkoutHistory(page: Page) {
  await page.getByRole('button', { name: 'History and insights' }).click();
  await expect(page.getByText('Recent workouts')).toBeVisible();
  await expect(page.getByText('Workout history')).toBeVisible();
}

test.describe('Workout', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'workout');
    await clearDatabase(page);
    await goToTab(page, 'workout');
  });

  test('shows empty state when no routines exist', async ({ page }) => {
    // W9.1 hierarchy: training actions lead; history is one collapsed
    // disclosure below routine management.
    await expect(page.getByText('Add routine', { exact: true })).toBeVisible();
    const section = page.locator(ACTIVE_SECTION_SELECTOR);
    await expect(section.getByText('Quick start')).toBeVisible();
    await expect(section.getByText('This week', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'History and insights' })).toBeVisible();
    await expect(page.getByText('Workout history')).toHaveCount(0);
  });

  test('does not add routine with empty name', async ({ page }) => {
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('Add routine', { exact: true })).toBeVisible();
  });

  test('adds a new routine', async ({ page }) => {
    await fillRoutineName(page, 'Push day');
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('Push day')).toBeVisible();
  });

  test('completes a workout', async ({ page }) => {
    await fillRoutineName(page, 'Pull day');
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('Pull day')).toBeVisible();
    await page.getByText('Complete workout', { exact: true }).first().click();
    // The session card only renders after the log write has refreshed state,
    // so the SQLite read below can never race the transaction commit.
    // so the SQLite read below can never race the transaction commit.
    await openWorkoutHistory(page);
    await expect(page.getByLabel(/Open session from/).first()).toBeVisible();
    // Real completion oracle, not just a heading that is always visible.
    const rows = await queryRows(
      page,
      "SELECT COUNT(*) AS n FROM workout_logs WHERE routine_id IN (SELECT id FROM workout_routines WHERE name = 'Pull day')",
    );
    expect(Number(rows[0]?.n)).toBe(1);
    await returnToApp(page);
    await goToTab(page, 'workout');
    await openWorkoutHistory(page);
    await expect(page.getByLabel(/Open session from/).first()).toBeVisible();
  });

  test('routine persists after reload', async ({ page }) => {
    await fillRoutineName(page, 'Leg day');
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('Leg day')).toBeVisible();

    await page.reload();
    await page.waitForLoadState('load');
    await goToTab(page, 'workout');
    await expect(page.getByText('Leg day')).toBeVisible();
  });

  test('swipe delete removes the routine after web confirmation', async ({ page }) => {
    await fillRoutineName(page, 'Leg press');
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('Leg press')).toBeVisible();
    await swipeLeftRevealWorkoutRoutineRow(page);
    await clickSwipeDeleteAction(page, 'Leg press');
    await page.getByText('Delete routine', { exact: true }).click({ force: true });
    await expect(page.getByText('Leg press')).not.toBeVisible();
  });

  test('routine detail Delete routine is reachable by Tab and confirms on Enter and Space', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await fillRoutineName(page, 'Keyboard routine');
    await page.getByText('Add routine', { exact: true }).click();
    const opener = page.getByRole('button', { name: 'Open Keyboard routine routine', exact: true });
    await opener.click();
    const detail = page.getByRole('dialog', { name: 'Keyboard routine', exact: true });
    const deleteButton = detail.getByRole('button', { name: 'Delete routine', exact: true });

    // Start at the sheet's close control, then walk the real Tab order.
    await detail.getByRole('button', { name: 'Close', exact: true }).focus();
    for (let i = 0; i < 20; i += 1) {
      await page.keyboard.press('Tab');
      if (await deleteButton.evaluate((el) => el === document.activeElement)) break;
    }
    await expect(deleteButton).toBeFocused();
    await expect(deleteButton).toBeVisible();
    await expect(deleteButton).toHaveCSS('outline-style', 'solid');
    await expect(deleteButton).toHaveCSS('outline-width', '2px');
    // The sheet springs from scale .96 to 1. Measure the settled hit target,
    // rather than taking a single box while that entrance is still running.
    await expect(async () => {
      const box = await deleteButton.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(360);
    }).toPass({ timeout: 5_000 });

    await page.keyboard.press('Enter');
    const confirmation = page.getByRole('dialog', { name: 'Remove routine', exact: true });
    await expect(confirmation).toBeVisible();
    await confirmation.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(confirmation).toHaveCount(0);
    await expect(detail).toBeVisible();
    await expect(deleteButton).toBeFocused();

    // The cancelled delete left the routine live in SQLite too.
    expect(
      await queryRows(
        page,
        "SELECT deleted_at FROM workout_routines WHERE name = 'Keyboard routine'",
      ),
    ).toEqual([{ deleted_at: null }]);
    await returnToApp(page);
    await goToTab(page, 'workout');
    await opener.click();
    await detail.getByRole('button', { name: 'Close', exact: true }).focus();
    for (let i = 0; i < 20; i += 1) {
      await page.keyboard.press('Tab');
      if (await deleteButton.evaluate((el) => el === document.activeElement)) break;
    }
    await expect(deleteButton).toBeFocused();
    await page.keyboard.press('Space');
    await expect(confirmation).toBeVisible();
    await confirmation.getByRole('button', { name: 'Delete routine', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(opener).toHaveCount(0);
    expect(
      await queryRows(
        page,
        "SELECT deleted_at FROM workout_routines WHERE name = 'Keyboard routine'",
      ),
    ).toEqual([{ deleted_at: expect.any(String) }]);
    expect(
      await queryRows(page, "SELECT operation FROM sync_outbox WHERE entity = 'workout_routines'"),
    ).toEqual([{ operation: 'delete' }]);
    await returnToApp(page);
  });

  test('deleting a planned routine clears its weekday instead of leaving a ghost plan', async ({
    page,
  }) => {
    await fillRoutineName(page, 'Planned leg day');
    await page.getByText('Add routine', { exact: true }).click();
    const weekday = await page.evaluate(() => {
      const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      return names[(new Date().getDay() + 6) % 7];
    });
    await page.getByText('Plan week', { exact: true }).click();
    const plan = page.getByRole('dialog', { name: 'Plan your week' });
    await plan
      .getByText(weekday, { exact: true })
      .locator('..')
      .getByRole('button', { name: `${weekday} Planned leg day`, exact: true })
      .click();
    await plan.getByLabel('Close').click();
    await expect(page.getByText("Start today's workout", { exact: true })).toBeVisible();

    await swipeLeftRevealWorkoutRoutineRow(page);
    await clickSwipeDeleteAction(page, 'Planned leg day');
    await page.getByText('Delete routine', { exact: true }).click({ force: true });
    await expect(page.getByRole('button', { name: 'Open Planned leg day routine' })).toHaveCount(0);

    // The weekday must stop pointing at the tombstoned routine: the dangling
    // reference made Today's hero promise "Planned for today" for a routine
    // that no longer exists while Workout itself said the day was unplanned.
    const planRows = await queryRows(
      page,
      `SELECT plan_kind, routine_id FROM workout_weekly_plan WHERE deleted_at IS NULL`,
    );
    expect(planRows).toEqual([]);

    await returnToApp(page);
    await page.waitForLoadState('load');
    await goToTab(page, 'overview');
    await expect(page.getByText('Planned for today', { exact: true })).toHaveCount(0);
  });

  test('timed session records weight/reps, timing, and a new personal record', async ({ page }) => {
    // Create a routine with one exercise whose active phase is short enough
    // to time out naturally inside the test budget.
    await fillRoutineName(page, 'Push day');
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('Push day')).toBeVisible();
    await page.getByText('Push day', { exact: true }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder(/e\.g\. Rows, Curls, Push-ups/i).fill('Bench Press');
    await dialog.getByText('Add', { exact: true }).click({ force: true });
    await expect(dialog.getByText('Start workout', { exact: true })).toBeVisible();
    await dialog.getByRole('textbox', { name: 'Active (seconds)' }).fill('8');
    // Wait until the shorter timing is committed and reflected back.
    await expect(dialog.getByRole('textbox', { name: 'Active (seconds)' })).toHaveValue('8', {
      timeout: 10_000,
    });

    await dialog.getByText('Start workout', { exact: true }).click({ force: true });

    // Run the single active phase: enter what was lifted while it runs, then
    // let it time out naturally (Skip would mark the set skipped).
    await expect(page.getByRole('button', { name: 'Complete set 1' })).toBeVisible();
    await page.getByText('Start', { exact: true }).first().click();
    await page.getByRole('textbox', { name: 'Weight' }).fill('80');
    await page.getByRole('textbox', { name: 'Reps' }).fill('8');
    await expect(page.getByText('Workout complete!')).toBeVisible({ timeout: 20_000 });

    await page.getByLabel('Notes (optional)').fill('Felt strong');
    await page.getByText('Save and finish', { exact: true }).click();

    // First-ever weighted set for the exercise is a new personal record.
    await expect(page.getByText('Workout saved')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('New personal records')).toBeVisible();
    await page.getByText('Done', { exact: true }).click();

    // History detail shows the real per-set provenance and PR math.
    await openWorkoutHistory(page);
    await page
      .getByLabel(/Open session from/)
      .first()
      .click();
    await expect(page.getByText('Session detail')).toBeVisible();
    // The detail dialog shows the exercise twice by design: once as the
    // exercise row and once under "Session personal records".
    const detail = page.getByRole('dialog');
    await expect(detail.getByText('Bench Press').first()).toBeVisible();
    await expect(page.getByText(/80 kg × 8/)).toBeVisible();
    await expect(detail.getByText(/est\. 1RM 101 kg · top 80 kg/)).toBeVisible();
    await expect(page.getByText('Duration')).toBeVisible();
    await expect(page.getByText('Quick log — no exercises recorded.')).not.toBeVisible();
  });

  test('finishing early never logs the set that was not performed', async ({ page }) => {
    // P1 on PR 196: the header's "Finish" ends the session before the last
    // prescribed set. The collectors walk phases up to the cursor and treat a
    // MISSING disposition as completed, so without an explicit boundary the
    // untouched set would be logged as done. Press Finish immediately, save, and
    // assert the durable rows carry no completed work at all.
    await fillRoutineName(page, 'Early finish day');
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('Early finish day')).toBeVisible();
    await page.getByText('Early finish day', { exact: true }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder(/e\.g\. Rows, Curls, Push-ups/i).fill('Bench Press');
    await dialog.getByText('Add', { exact: true }).click({ force: true });
    await expect(dialog.getByText('Start workout', { exact: true })).toBeVisible();
    await dialog.getByRole('textbox', { name: 'Active (seconds)' }).fill('8');
    await expect(dialog.getByRole('textbox', { name: 'Active (seconds)' })).toHaveValue('8', {
      timeout: 10_000,
    });
    await dialog.getByText('Start workout', { exact: true }).click({ force: true });

    // Nothing performed: Finish straight away.
    await expect(page.getByRole('button', { name: 'Complete set 1' })).toBeVisible();
    await page.getByRole('button', { name: 'Finish workout' }).click();
    await expect(page.getByText('Workout complete!')).toBeVisible({ timeout: 15_000 });
    await page.getByText('Save and finish', { exact: true }).click();
    await expect(page.getByText('Workout saved')).toBeVisible({ timeout: 10_000 });
    await page.getByText('Done', { exact: true }).click();

    // The log exists (the session was saved) but records ZERO completed sets.
    const logs = await queryRows(
      page,
      "SELECT id FROM workout_logs WHERE routine_id IN (SELECT id FROM workout_routines WHERE name = 'Early finish day')",
    );
    expect(logs.length).toBe(1);
    const logId = String(logs[0]?.id);
    const completedSets = await queryRows(
      page,
      `SELECT COUNT(*) AS n
         FROM workout_session_sets s
         JOIN workout_session_exercises e ON e.id = s.session_exercise_id
        WHERE e.log_id = '${logId}' AND s.completed = 1`,
    );
    expect(Number(completedSets[0]?.n)).toBe(0);
    const setsCompleted = await queryRows(
      page,
      `SELECT SUM(sets_completed) AS n FROM workout_session_exercises WHERE log_id = '${logId}'`,
    );
    expect(Number(setsCompleted[0]?.n ?? 0)).toBe(0);
  });

  test('double-tapping Save and finish logs exactly one workout', async ({ page }) => {
    // CG-3 defect class on the session finish path: two taps in the same tick
    // must not log two workouts. The finish handler holds a synchronous
    // re-entry guard, so the second press is dropped before any write begins.
    await fillRoutineName(page, 'Double tap day');
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('Double tap day')).toBeVisible();
    await page.getByText('Double tap day', { exact: true }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder(/e\.g\. Rows, Curls, Push-ups/i).fill('Bench Press');
    await dialog.getByText('Add', { exact: true }).click({ force: true });
    await expect(dialog.getByText('Start workout', { exact: true })).toBeVisible();
    await dialog.getByRole('textbox', { name: 'Active (seconds)' }).fill('8');
    await expect(dialog.getByRole('textbox', { name: 'Active (seconds)' })).toHaveValue('8', {
      timeout: 10_000,
    });

    await dialog.getByText('Start workout', { exact: true }).click({ force: true });

    await expect(page.getByRole('button', { name: 'Complete set 1' })).toBeVisible();
    await page.getByText('Start', { exact: true }).first().click();
    await page.getByRole('textbox', { name: 'Weight' }).fill('80');
    await page.getByRole('textbox', { name: 'Reps' }).fill('8');
    await expect(page.getByText('Workout complete!')).toBeVisible({ timeout: 20_000 });

    // Two complete presses in the same tick — the fastest a double-tap can land.
    await rapidPress(page.getByText('Save and finish', { exact: true }), 2);

    await expect(page.getByText('Workout saved')).toBeVisible({ timeout: 10_000 });
    await page.getByText('Done', { exact: true }).click();

    // Strict one-row contract: a double-tap is ONE workout, never two.
    const rows = await queryRows(
      page,
      "SELECT COUNT(*) AS n FROM workout_logs WHERE routine_id IN (SELECT id FROM workout_routines WHERE name = 'Double tap day')",
    );
    expect(Number(rows[0]?.n)).toBe(1);
  });

  test('failed save keeps a durable recovery payload and a remount retry logs once', async ({
    page,
  }) => {
    // Force the first workout_logs insert to fail, without adding a production
    // failure hook. The screen must retain the completed session durably; after
    // a remount the landing must offer to finish saving it, and the retry must
    // commit exactly one log.
    await runSql(
      page,
      `CREATE TRIGGER e2e_fail_workout_log_insert
       BEFORE INSERT ON workout_logs
       BEGIN SELECT RAISE(ABORT, 'forced e2e save failure'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'workout');

    await fillRoutineName(page, 'Recovery day');
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('Recovery day')).toBeVisible();
    await page.getByText('Recovery day', { exact: true }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder(/e\.g\. Rows, Curls, Push-ups/i).fill('Bench Press');
    await dialog.getByText('Add', { exact: true }).click({ force: true });
    await expect(dialog.getByText('Start workout', { exact: true })).toBeVisible();
    await dialog.getByRole('textbox', { name: 'Active (seconds)' }).fill('8');
    await expect(dialog.getByRole('textbox', { name: 'Active (seconds)' })).toHaveValue('8', {
      timeout: 10_000,
    });
    await dialog.getByText('Start workout', { exact: true }).click({ force: true });

    await expect(page.getByRole('button', { name: 'Complete set 1' })).toBeVisible();
    await page.getByText('Start', { exact: true }).first().click();
    await page.getByRole('textbox', { name: 'Weight' }).fill('80');
    await page.getByRole('textbox', { name: 'Reps' }).fill('8');
    await expect(page.getByText('Workout complete!')).toBeVisible({ timeout: 20_000 });

    await page.getByText('Save and finish', { exact: true }).click();
    await expect(
      page.getByText('This workout could not be saved. Your progress is still here — try again.', {
        exact: true,
      }),
    ).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Try saving again', { exact: true })).toBeVisible();

    const pendingRows = await queryRows(
      page,
      `SELECT value FROM app_meta WHERE key = 'workout.pending_save'`,
    );
    expect(pendingRows).toHaveLength(1);
    const pending = JSON.parse(String(pendingRows[0]?.value)) as {
      routineName?: string;
      enteredSets?: Record<string, { weight?: string; reps?: string }>;
    };
    expect(pending.routineName).toBe('Recovery day');
    expect(pending.enteredSets?.['0']).toMatchObject({ weight: '80', reps: '8' });
    const before = await queryRows(
      page,
      "SELECT COUNT(*) AS n FROM workout_logs WHERE routine_id IN (SELECT id FROM workout_routines WHERE name = 'Recovery day')",
    );
    expect(Number(before[0]?.n)).toBe(0);

    await runSql(page, 'DROP TRIGGER e2e_fail_workout_log_insert');
    await returnToApp(page);
    await goToTab(page, 'workout');
    await expect(page.getByText('Workout finished — not saved yet')).toBeVisible();
    await page.getByText('Save finished workout', { exact: true }).click();
    await expect(page.getByText('Workout complete!')).toBeVisible({ timeout: 10_000 });
    await page.getByText('Save and finish', { exact: true }).click();
    await expect(page.getByText('Workout saved')).toBeVisible({ timeout: 10_000 });

    const after = await queryRows(
      page,
      "SELECT COUNT(*) AS n FROM workout_logs WHERE routine_id IN (SELECT id FROM workout_routines WHERE name = 'Recovery day')",
    );
    expect(Number(after[0]?.n)).toBe(1);
    const cleared = await queryRows(
      page,
      `SELECT value FROM app_meta WHERE key = 'workout.pending_save'`,
    );
    expect(cleared).toHaveLength(0);
  });

  test('double-tapping Complete workout logs exactly one workout', async ({ page }) => {
    // CG-3 defect class on the quick-complete path: `onCompleteWorkout` is
    // fire-and-forget with no re-entry check, so two taps in the same tick
    // both pass and each mints a fresh `wrk` log id (plus double XP). The
    // shared synchronous guard drops the second press before any write begins.
    await fillRoutineName(page, 'Double tap quick');
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('Double tap quick')).toBeVisible();

    // Two complete presses in the same tick — the fastest a double-tap can land.
    await rapidPress(page.getByText('Complete workout', { exact: true }).first(), 2);

    // The session card only renders after the log write has refreshed state,
    // so the SQLite read below can never race the transaction commit.
    await openWorkoutHistory(page);
    await expect(page.getByLabel(/Open session from/).first()).toBeVisible();
    // Strict one-row contract: a double-tap is ONE workout, never two.
    const rows = await queryRows(
      page,
      "SELECT COUNT(*) AS n FROM workout_logs WHERE routine_id IN (SELECT id FROM workout_routines WHERE name = 'Double tap quick')",
    );
    expect(Number(rows[0]?.n)).toBe(1);
  });

  test('double-tapping Add routine creates exactly one routine', async ({ page }) => {
    // Same CG-3 class on the add-routine path: `onCreate` awaits `addRoutine`
    // (fresh `wrk` id per call) with no in-flight guard, so a same-tick
    // double-tap inserts two templates.
    await fillRoutineName(page, 'Double tap routine');

    // Two add presses in the same tick — the fastest a double-tap can land.
    await rapidPress(page.getByText('Add routine', { exact: true }), 2);

    await expect(page.getByText('Double tap routine')).toBeVisible();
    // Strict one-row contract: a double-tap is ONE routine, never two.
    const rows = await queryRows(
      page,
      "SELECT COUNT(*) AS n FROM workout_routines WHERE name = 'Double tap routine' AND deleted_at IS NULL",
    );
    expect(Number(rows[0]?.n)).toBe(1);
  });

  test('quick-complete logs are labeled distinctly from timed sessions', async ({ page }) => {
    // A routine with exercises exists but was never run through the timer;
    // the quick "Complete workout" action logs a content-free session.
    await fillRoutineName(page, 'Push day');
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('Push day')).toBeVisible();
    await page.getByText('Push day', { exact: true }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder(/e\.g\. Rows, Curls, Push-ups/i).fill('Bench Press');
    await dialog.getByText('Add', { exact: true }).click({ force: true });
    // Close without force: the Add handler re-renders the dialog async, and a
    // forced click during that window is silently dropped, leaving the modal
    // open. Wait for the close to actually land before touching the page.
    await dialog.getByLabel('Close').click();
    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 10_000 });

    await fillRoutineName(page, 'Quick day');
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('Quick day')).toBeVisible();
    await page.getByText('Complete workout', { exact: true }).first().click();

    // The quick log is the only (and therefore newest) session.
    await openWorkoutHistory(page);
    await page
      .getByLabel(/Open session from/)
      .first()
      .click();
    await expect(page.getByText('Quick log — no exercises recorded.')).toBeVisible();
    await expect(page.getByText('Bench Press')).not.toBeVisible();
  });

  test('renames a routine template without disturbing past sessions', async ({ page }) => {
    await fillRoutineName(page, 'Draft name');
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('Draft name')).toBeVisible();
    await page.getByText('Complete workout', { exact: true }).first().click();
    await openWorkoutHistory(page);
    await expect(page.getByLabel(/Open session from/).first()).toBeVisible();

    await page.getByText('Draft name', { exact: true }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Rename routine' }).click();
    await dialog.getByRole('textbox', { name: 'Routine name' }).fill('Final name');
    await dialog.getByRole('button', { name: 'Save routine name' }).click();
    await expect(dialog.getByText('Final name')).toBeVisible();
    await dialog.getByLabel('Close').click();
    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Final name', { exact: true }).first()).toBeVisible();

    // The earlier quick log keeps its snapshot name — template edits never
    // rewrite completed history.
    const names = await queryRows(page, 'SELECT routine_name FROM workout_logs');
    expect(names.map((row) => row.routine_name)).toEqual(['Draft name']);
    await returnToApp(page);
    await goToTab(page, 'workout');
    await expect(page.getByText('Final name', { exact: true }).first()).toBeVisible();
  });

  test('accidentally logged session can be deleted and disappears from history', async ({
    page,
  }) => {
    await fillRoutineName(page, 'Oops quick log');
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('Oops quick log')).toBeVisible();
    await page.getByText('Complete workout', { exact: true }).first().click();
    await openWorkoutHistory(page);
    await expect(page.getByLabel(/Open session from/).first()).toBeVisible();

    const countAfterComplete = await queryRows(page, 'SELECT COUNT(*) AS n FROM workout_logs');
    expect(Number(countAfterComplete[0]?.n)).toBe(1);
    await returnToApp(page);
    await goToTab(page, 'workout');

    await openWorkoutHistory(page);
    await page
      .getByLabel(/Open session from/)
      .first()
      .click();
    const detail = page.getByRole('dialog');
    await expect(detail.getByText('Session detail')).toBeVisible();
    await expect(detail.getByText('Quick log — no exercises recorded.')).toBeVisible();
    await detail.getByRole('button', { name: 'Delete logged session' }).click();
    await page.getByText('Delete session', { exact: true }).last().click({ force: true });

    await expect(page.getByText('Recent workouts')).toHaveCount(0);
    // The routine template survives; only the mistaken log row is gone.
    await expect(page.getByText('Oops quick log', { exact: true }).first()).toBeVisible();
    const countAfterDelete = await queryRows(page, 'SELECT COUNT(*) AS n FROM workout_logs');
    expect(Number(countAfterDelete[0]?.n)).toBe(0);
    const routines = await queryRows(page, 'SELECT COUNT(*) AS n FROM workout_routines');
    expect(Number(routines[0]?.n)).toBe(1);
    await returnToApp(page);
  });

  test('custom exercise manager edits, archives, and restores custom exercises', async ({
    page,
  }) => {
    // Seed a custom exercise at the DB layer (picker creation is covered by
    // the gym-v2 journey) so the manager can be exercised without nesting a
    // second dialog stack.
    await queryRows(
      page,
      `INSERT INTO custom_exercises (id, name, description, primary_area, secondary_areas, equipment, modality, unilateral, supports_external_load, created_at, updated_at, deleted_at)
       VALUES ('cex_e2e_manager', 'Cable Fly', NULL, 'chest', '[]', 'cable', 'weighted_strength', 0, 1, datetime('now'), datetime('now'), NULL)`,
    );
    await returnToApp(page);
    await goToTab(page, 'workout');

    await fillRoutineName(page, 'Custom manager');
    await page.getByText('Add routine', { exact: true }).click();
    await page.getByText('Custom manager', { exact: true }).first().click();

    const builder = page.getByRole('dialog', { name: 'Custom manager' });
    await builder.getByRole('button', { name: 'Manage custom exercises' }).click();
    // Scope by the dialog's ACCESSIBLE NAME, never by stack position.
    // `page.getByRole('dialog').last()` was the real flake here: a locator is
    // lazy, so it re-resolved on every use, and across the confirm→archive
    // transition the modal stack passes through
    // `Archive custom exercise` → `<unnamed>` → `Custom exercises`. Whenever a
    // later assertion ran on a frame whose topmost dialog was the confirmation
    // sheet (or RN-Web's still-activating container), `.last()` bound to the
    // wrong container and the lookup failed. Every Modal is named via
    // `dialogA11yProps`, so the name is the stable identity.
    const manager = page.getByRole('dialog', { name: 'Custom exercises' });
    await expect(manager.getByText('Cable Fly')).toBeVisible();

    await manager.getByRole('button', { name: 'Archive custom exercise Cable Fly' }).click();
    await page.getByText('Archive exercise', { exact: true }).last().click({ force: true });
    // Assert the badge on THIS exercise's row, not anywhere in the dialog, so
    // the claim under test is "the archived row is marked archived". Row
    // scoping also removes the old dependence on `exact: true` merely to dodge
    // the "Showing archived" filter pill: a substring match on the pill could
    // not satisfy a lookup anchored to the Cable Fly row.
    const archivedRow = manager.getByText('Cable Fly', { exact: true }).locator('..');
    await expect(archivedRow.getByText('Archived', { exact: true })).toBeVisible();
    await manager.getByRole('button', { name: 'Restore custom exercise Cable Fly' }).click();
    await expect(
      manager.getByRole('button', { name: 'Archive custom exercise Cable Fly' }),
    ).toBeVisible();

    await manager.getByRole('button', { name: 'Edit custom exercise Cable Fly' }).click();
    await manager.getByRole('textbox', { name: 'Edit custom exercise name' }).fill('Pec Deck');
    await manager.getByRole('button', { name: 'Save custom exercise changes' }).click();
    await expect(manager.getByText('Pec Deck')).toBeVisible();

    await manager.getByLabel('Close').click();
    // Library picker now lists the renamed exercise for routine building.
    await builder.getByText('Choose from exercise library', { exact: true }).click();
    // Name-scoped for the same reason as `manager` above: `.last()` re-resolves
    // to whatever is topmost while the builder and picker overlap.
    const picker = page.getByRole('dialog', { name: 'Exercise library' });
    await picker.getByRole('textbox', { name: 'Exercise library search' }).fill('Pec Deck');
    await expect(picker.getByRole('button', { name: 'Add Pec Deck' })).toBeVisible();
  });
});
