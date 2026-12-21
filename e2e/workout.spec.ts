import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp } from './helpers/dbHarness';
import { fillRoutineName } from './helpers/forms';
import { rapidPress } from './helpers/gestures';

/**
 * Core V2 Workout Arena (`EnergyArenaScreen`) regression suite:
 * empty state + starter deck, routine creation & validation, persistence across
 * reload, live set logging & milestone completion, confirmed soft-delete
 * (including keyboard Cancel / Confirm + outbox intent), zero-work guard,
 * active-session cancel confirmation, and CG-3 double-tap idempotency.
 */

const WORKOUT_PANEL = '#sh-section-panel-workout';

async function createRoutine(
  page: Page,
  name: string,
  options?: { description?: string; exercises?: string },
) {
  await fillRoutineName(page, name);
  const dialog = page.getByRole('dialog', { name: 'Create Routine' });
  if (options?.description !== undefined) {
    await dialog
      .getByPlaceholder('Chest, shoulders, triceps power', { exact: true })
      .fill(options.description);
  }
  if (options?.exercises !== undefined) {
    await dialog
      .getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', { exact: true })
      .fill(options.exercises);
  }
  await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 15_000 });
  await expect(page.locator(WORKOUT_PANEL).getByText(name, { exact: true }).first()).toBeVisible({
    timeout: 15_000,
  });
}

test.describe('Workout', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'workout');
    await clearDatabase(page);
    await goToTab(page, 'workout');
  });

  test('shows empty state with starter deck when no routines exist', async ({ page }) => {
    const panel = page.locator(WORKOUT_PANEL);
    await expect(panel.getByText('Workout Arena', { exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'New Routine', exact: true })).toBeVisible();
    await expect(panel.getByText('Routine Deck (0)', { exact: true })).toBeVisible();
    await expect(panel.getByText('0 sessions this week', { exact: true })).toBeVisible();
    await expect(panel.getByText('0 in last 28d', { exact: true })).toBeVisible();
    await expect(
      panel.getByRole('button', { name: 'Install Starter Routines', exact: true }),
    ).toBeVisible();
    await expect(panel.getByText('YOUR ROUTINE DECK (0)', { exact: true })).toBeVisible();
    await expect(panel.getByText('Upper Body Ignite', { exact: true })).toBeVisible();
    await expect(panel.getByText('Full Body Kinetic', { exact: true })).toBeVisible();
    await expect(panel.getByText('Sunlit Mobility Flow', { exact: true })).toBeVisible();
  });

  test('does not add routine with empty name', async ({ page }) => {
    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'New Routine', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });
    await expect(dialog).toBeVisible();

    const saveBtn = dialog.getByRole('button', { name: 'Save Routine', exact: true });
    await expect(saveBtn).toBeDisabled();
    await saveBtn.click({ force: true });
    await expect(dialog).toBeVisible();

    const rows = await queryRows(
      page,
      'SELECT COUNT(*) AS n FROM workout_routines WHERE deleted_at IS NULL',
    );
    expect(Number(rows[0]?.n)).toBe(0);
  });

  test('adds a new routine and persists across reload', async ({ page }) => {
    await createRoutine(page, 'Leg day', {
      description: 'Quads and posterior chain',
      exercises: 'Barbell Back Squat, Romanian Deadlift',
    });

    const panel = page.locator(WORKOUT_PANEL);
    await expect(panel.getByText('YOUR ROUTINE DECK (1)', { exact: true })).toBeVisible();
    await expect(panel.getByText('2 exercises', { exact: true })).toBeVisible();
    await expect(panel.getByText('Barbell Back Squat', { exact: true })).toBeVisible();
    await expect(panel.getByText('Romanian Deadlift', { exact: true })).toBeVisible();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await goToTab(page, 'workout');
    await expect(panel.getByText('Leg day', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(panel.getByText('Barbell Back Squat', { exact: true })).toBeVisible();

    const routines = await queryRows(
      page,
      `SELECT name, description FROM workout_routines WHERE deleted_at IS NULL`,
    );
    expect(routines).toEqual([{ name: 'Leg day', description: 'Quads and posterior chain' }]);
    const exercises = await queryRows(
      page,
      `SELECT name FROM routine_exercises WHERE deleted_at IS NULL ORDER BY sort_order ASC`,
    );
    expect(exercises).toEqual([{ name: 'Barbell Back Squat' }, { name: 'Romanian Deadlift' }]);
    // Adding exercises touches the parent routine row, coalescing the outbox
    // entry from create -> update while each routine_exercise is queued as create.
    const outbox = await queryRows(
      page,
      `SELECT operation FROM sync_outbox WHERE entity = 'workout_routines'`,
    );
    expect(outbox).toEqual([{ operation: 'update' }]);
    const exOutbox = await queryRows(
      page,
      `SELECT COUNT(*) AS n FROM sync_outbox WHERE entity = 'routine_exercises' AND operation = 'create'`,
    );
    expect(Number(exOutbox[0]?.n)).toBe(2);
  });

  test('adds a starter routine into the deck', async ({ page }) => {
    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Add to My Deck', exact: true }).first().click();
    await expect(panel.getByText('YOUR ROUTINE DECK (1)', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      panel.getByRole('button', { name: 'Start Upper Body Ignite', exact: true }),
    ).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT name FROM workout_routines WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([{ name: 'Upper Body Ignite' }]);
  });

  test('completes a live workout session and persists log, sets, and weekly count', async ({
    page,
  }) => {
    await createRoutine(page, 'Pull day', { exercises: 'Barbell Bench Press' });

    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();

    await expect(panel.getByText('LIVE SESSION', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('0/3', { exact: true })).toBeVisible();

    // Adjust set 1 weight (+2.5 -> 22.5) and reps (+1 -> 11) before completing.
    await panel.getByRole('button', { name: 'Increase weight for set 1', exact: true }).click();
    await panel.getByRole('button', { name: 'Increase reps for set 1', exact: true }).click();
    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();

    await expect(panel.getByText('1/3', { exact: true })).toBeVisible();
    await expect(panel.getByText(/REST 01:00|REST 00:5\d/)).toBeVisible();

    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await expect(page.getByText('Pull day Crushed!', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(/1 set completed/)).toBeVisible();
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();

    await expect(panel.getByText('1 session this week', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(panel.getByText('1 in last 28d', { exact: true })).toBeVisible();

    // Real SQLite completion oracles across workout_logs + workout_session_sets.
    const logs = await queryRows(
      page,
      `SELECT routine_name FROM workout_logs
       WHERE routine_id IN (SELECT id FROM workout_routines WHERE name = 'Pull day')`,
    );
    expect(logs).toEqual([{ routine_name: 'Pull day' }]);
    const sets = await queryRows(
      page,
      `SELECT e.exercise_name, s.set_number, s.weight, s.reps, s.completed
         FROM workout_session_sets s
         JOIN workout_session_exercises e ON e.id = s.session_exercise_id
        WHERE s.completed = 1
        ORDER BY s.set_number ASC`,
    );
    expect(sets).toEqual([
      {
        exercise_name: 'Barbell Bench Press',
        set_number: 1,
        weight: 22.5,
        reps: 11,
        completed: 1,
      },
    ]);

    await returnToApp(page);
    await goToTab(page, 'workout');
    await expect(panel.getByText('1 session this week', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
  });

  test('blocks finishing a live session with zero completed sets', async ({ page }) => {
    await createRoutine(page, 'Early finish day', { exercises: 'Barbell Bench Press' });

    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();
    await expect(panel.getByText('LIVE SESSION', { exact: true })).toBeVisible({ timeout: 15_000 });

    const finishBtn = panel.getByRole('button', { name: 'Finish Workout', exact: true });
    await expect(finishBtn).toBeDisabled();
    await finishBtn.click({ force: true });

    // Session stays live and zero logs are written.
    await expect(panel.getByText('LIVE SESSION', { exact: true })).toBeVisible();
    const logs = await queryRows(page, 'SELECT COUNT(*) AS n FROM workout_logs');
    expect(Number(logs[0]?.n)).toBe(0);
  });

  test('canceling a session with completed sets confirms before discarding', async ({ page }) => {
    await createRoutine(page, 'Cancel guard day', { exercises: 'Barbell Bench Press' });

    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();
    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
    await expect(panel.getByText('1/3', { exact: true })).toBeVisible();

    await panel.getByRole('button', { name: 'Cancel', exact: true }).click();
    const confirm = page.getByRole('dialog', { name: 'End Workout' });
    await expect(confirm).toBeVisible();
    await expect(confirm.getByText('End workout without saving?', { exact: true })).toBeVisible();

    // Keep Training returns to the live session with set 1 still checked.
    await confirm.getByRole('button', { name: 'Keep Training', exact: true }).click();
    await expect(confirm).toHaveCount(0);
    await expect(panel.getByText('1/3', { exact: true })).toBeVisible();

    // Discard Session exits to Arena home without creating a log.
    await panel.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: 'Discard Session', exact: true }).click();
    await expect(panel.getByText('Workout Arena', { exact: true })).toBeVisible();

    const logs = await queryRows(page, 'SELECT COUNT(*) AS n FROM workout_logs');
    expect(Number(logs[0]?.n)).toBe(0);
  });

  test('removing a routine supports keyboard cancel and confirm, soft-deletes, and preserves past logs', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await createRoutine(page, 'Keyboard routine', { exercises: 'Barbell Bench Press' });

    const panel = page.locator(WORKOUT_PANEL);
    // Log one session first so we verify history survives routine removal.
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();
    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();
    await expect(panel.getByText('1 session this week', { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    const deleteTrigger = panel.getByRole('button', {
      name: 'Delete Keyboard routine',
      exact: true,
    });
    await deleteTrigger.click();
    const confirmation = page.getByRole('dialog', { name: 'Remove Routine' });
    await expect(confirmation).toBeVisible();

    // Cancel via Escape keeps the routine live in UI and SQLite.
    await page.keyboard.press('Escape');
    await expect(confirmation).toHaveCount(0);
    await expect(deleteTrigger).toBeVisible();
    expect(
      await queryRows(
        page,
        "SELECT deleted_at FROM workout_routines WHERE name = 'Keyboard routine'",
      ),
    ).toEqual([{ deleted_at: null }]);

    await returnToApp(page);
    await goToTab(page, 'workout');
    await deleteTrigger.click();
    await expect(confirmation).toBeVisible();
    const confirmBtn = confirmation.getByRole('button', { name: 'Remove Routine', exact: true });
    await confirmBtn.focus();
    await page.keyboard.press('Enter');

    await expect(confirmation).toHaveCount(0);
    await expect(deleteTrigger).toHaveCount(0);
    await expect(panel.getByText('1 session this week', { exact: true })).toBeVisible();

    expect(
      await queryRows(
        page,
        "SELECT deleted_at FROM workout_routines WHERE name = 'Keyboard routine'",
      ),
    ).toEqual([{ deleted_at: expect.any(String) }]);
    expect(
      await queryRows(page, "SELECT operation FROM sync_outbox WHERE entity = 'workout_routines'"),
    ).toEqual([{ operation: 'delete' }]);
    // Past logged session survives the routine soft-delete.
    expect(
      await queryRows(
        page,
        "SELECT routine_name FROM workout_logs WHERE routine_name = 'Keyboard routine'",
      ),
    ).toEqual([{ routine_name: 'Keyboard routine' }]);
    await returnToApp(page);
  });

  test('double-tapping Save Routine creates exactly one routine', async ({ page }) => {
    await fillRoutineName(page, 'Double tap routine');
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });
    await rapidPress(dialog.getByRole('button', { name: 'Save Routine', exact: true }), 2);

    await expect(dialog).toBeHidden({ timeout: 15_000 });
    await expect(
      page.locator(WORKOUT_PANEL).getByText('Double tap routine', { exact: true }).first(),
    ).toBeVisible();

    const rows = await queryRows(
      page,
      "SELECT COUNT(*) AS n FROM workout_routines WHERE name = 'Double tap routine' AND deleted_at IS NULL",
    );
    expect(Number(rows[0]?.n)).toBe(1);
  });

  test('double-tapping Finish Workout logs exactly one workout', async ({ page }) => {
    await createRoutine(page, 'Double tap day', { exercises: 'Barbell Bench Press' });

    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();
    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();

    await rapidPress(panel.getByRole('button', { name: 'Finish Workout', exact: true }), 2);
    await expect(page.getByText('Double tap day Crushed!', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();

    const rows = await queryRows(
      page,
      "SELECT COUNT(*) AS n FROM workout_logs WHERE routine_id IN (SELECT id FROM workout_routines WHERE name = 'Double tap day')",
    );
    expect(Number(rows[0]?.n)).toBe(1);
  });
});
