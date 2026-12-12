import { test, expect } from './fixtures';
import { clearDatabase } from './helpers/db';
import { queryRows } from './helpers/dbHarness';
import { goToTab, sectionTab } from './helpers/navigation';
import { switchSection } from './helpers/oracles';
import { clickCaloriesAddEntry } from './helpers/forms';
import { installClock } from './helpers/clock';

/**
 * M2 Brilliant/Duolingo Core Experience E2E contract.
 *
 * Covers the four core M2 pillars end-to-end with UI + SQLite row oracles:
 *  1. Focus Option A: wall-clock deadline persistence across reload + paused
 *     timer non-completion across reload and elapsed time.
 *  2. Nutrition: tab/heading rename + NumberStepperField +/-/typing & meal logging.
 *  3. Habits: optional `unit` creation/display + Focus-to-Habit association link.
 *  4. Workout: starter templates (Full Body / Upper-Lower / PPL), `kg`/`lb`
 *     weight unit switch, and post-hoc set editing on a logged workout.
 */

test.describe('M2 — Focus Option A wall-clock & pause persistence', () => {
  test('active timer persists wall-clock deadline across page reload and completes on expiry', async ({
    page,
  }) => {
    const startWallClock = new Date('2026-08-10T09:00:00.000Z');
    await installClock(page, startWallClock);
    await goToTab(page, 'pomodoro');
    await clearDatabase(page);
    await goToTab(page, 'pomodoro');

    // Start a default 25-minute focus session.
    await page.getByText('Start focus', { exact: true }).click();
    await expect(page.getByText('Pause', { exact: true })).toBeEnabled({ timeout: 5_000 });

    // Let 5 minutes elapse before reloading the page.
    await page.clock.fastForward(5 * 60 * 1000);
    await expect(page.getByLabel(/^Focus running, (19|20):\d{2} remaining$/)).toBeVisible({
      timeout: 5_000,
    });

    // Reload the app; Option A must reconcile from persisted wall-clock deadline.
    await page.reload({ waitUntil: 'load' });
    await switchSection(page, 'pomodoro');

    await expect(page.getByText('Pause', { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByLabel(/^Focus running, (19|20):\d{2} remaining$/)).toBeVisible({
      timeout: 10_000,
    });

    // Fast-forward past the remaining 20 minutes so the timer completes naturally.
    await page.clock.fastForward(20 * 60 * 1000 + 2_000);
    await expect(page.getByText('Focused 25 min')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('What did you focus on?').first()).toBeVisible({
      timeout: 10_000,
    });

    const rows = await queryRows(
      page,
      `SELECT session_type, duration_seconds FROM pomodoro_sessions WHERE session_type = 'focus'`,
    );
    expect(rows).toHaveLength(1);
    expect(Number(rows[0]?.duration_seconds)).toBe(1500);
  });

  test('paused timer does NOT falsely complete across reload or elapsed wall-clock time', async ({
    page,
  }) => {
    const startWallClock = new Date('2026-08-10T10:00:00.000Z');
    await installClock(page, startWallClock);
    await goToTab(page, 'pomodoro');
    await clearDatabase(page);
    await goToTab(page, 'pomodoro');

    await page.getByText('Start focus', { exact: true }).click();
    await expect(page.getByText('Pause', { exact: true })).toBeEnabled({ timeout: 5_000 });

    // Run 2 minutes, then pause.
    await page.clock.fastForward(2 * 60 * 1000);
    await page.getByText('Pause', { exact: true }).click();
    await expect(page.getByText('Resume', { exact: true })).toBeVisible({ timeout: 5_000 });

    // Jump wall-clock 60 minutes forward (well past the original 25m duration)
    // and reload the page. A paused session must stay paused and never auto-complete.
    await page.clock.setSystemTime(new Date('2026-08-10T11:02:00.000Z'));
    await page.reload({ waitUntil: 'load' });
    await switchSection(page, 'pomodoro');

    await expect(page.getByText('Resume', { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.text-5xl').getByText(/^(22|23):\d{2}$/)).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText('Focused 25 min')).toHaveCount(0);

    const rows = await queryRows(page, 'SELECT COUNT(*) AS n FROM pomodoro_sessions');
    expect(Number(rows[0]?.n ?? 0)).toBe(0);
  });
});

test.describe('M2 — Nutrition rename & NumberStepperField logging', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'calories');
    await clearDatabase(page);
    await goToTab(page, 'calories');
  });

  test('shows Nutrition tab/heading and logs a meal via NumberStepperField +/- and typing', async ({
    page,
  }) => {
    // User-facing rename: tab and heading both read "Nutrition".
    await expect(sectionTab(page, 'Nutrition')).toBeVisible();
    await expect(page.getByText('Nutrition', { exact: true }).first()).toBeVisible();

    // Increment Protein twice (+5 each => 10), then decrement once (-5 => 5).
    const proteinInput = page.getByRole('textbox', { name: 'Calories entry protein', exact: true });
    await page.getByRole('button', { name: 'Increase Protein', exact: true }).click();
    await page.getByRole('button', { name: 'Increase Protein', exact: true }).click();
    await expect(proteinInput).toHaveValue('10');
    await page.getByRole('button', { name: 'Decrease Protein', exact: true }).click();
    await expect(proteinInput).toHaveValue('5');

    // Type directly into Carbs, Fats, Fiber, and Food.
    await page.getByRole('textbox', { name: 'Calories entry carbs', exact: true }).fill('20');
    await page.getByRole('textbox', { name: 'Calories entry fat', exact: true }).fill('10');
    await page.getByRole('textbox', { name: 'Calories entry fiber', exact: true }).fill('4');
    await page
      .getByRole('textbox', { name: 'Calories entry food', exact: true })
      .fill('Protein oats');

    // (5*4) + ((20-4)*4) + (4*2) + (10*9) = 20 + 64 + 8 + 90 = 182 kcal.
    await expect(page.getByText('182', { exact: true }).first()).toBeVisible();

    await clickCaloriesAddEntry(page);
    await expect(page.getByText('Protein oats', { exact: true })).toBeVisible({ timeout: 10_000 });

    const rows = await queryRows(
      page,
      `SELECT food_name, calories, protein, carbs, fats, fiber FROM calorie_entries WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([
      {
        food_name: 'Protein oats',
        calories: 182,
        protein: 5,
        carbs: 20,
        fats: 10,
        fiber: 4,
      },
    ]);
  });
});

test.describe('M2 — Habits optional unit & Focus-to-Habit linkage', () => {
  test('creates a habit with an optional unit and links it to a Focus session', async ({
    page,
  }) => {
    await installClock(page, new Date('2026-08-10T12:00:00.000Z'));
    await goToTab(page, 'habits');
    await clearDatabase(page);
    await goToTab(page, 'habits');

    // Open New Habit modal and fill name + optional unit.
    await expect(page.getByText(/Today's consistency/i)).toBeVisible({ timeout: 15_000 });
    await page.getByLabel('Add habit').click({ force: true });
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Habit name').fill('Deep Reading');
    await dialog.getByPlaceholder('e.g. min, glasses, pages').fill('pages');
    await dialog.getByRole('button', { name: 'Create habit', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Habit is visible with its name and optional unit.
    await expect(page.getByText('Deep Reading', { exact: true }).first()).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText(/pages/i).first()).toBeVisible();

    // Switch to Focus and link the newly created habit.
    await switchSection(page, 'pomodoro');
    await page.getByRole('button', { name: 'Choose a task or habit', exact: true }).click();
    await page.getByRole('button', { name: 'Link habit Deep Reading', exact: true }).click();
    await expect(page.getByText(/Linked habit: Deep Reading/)).toBeVisible();

    // Start and complete the focus session to verify habit_id persists in pomodoro_sessions.
    await page.getByText('Start focus', { exact: true }).click();
    await expect(page.getByText('Pause', { exact: true })).toBeEnabled({ timeout: 5_000 });
    await page.clock.fastForward(25 * 60 * 1000 + 2_000);
    await expect(page.getByText('Focused 25 min')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('What did you focus on?').first()).toBeVisible({
      timeout: 10_000,
    });

    const habitRows = await queryRows(
      page,
      `SELECT id, name, unit FROM habits WHERE deleted_at IS NULL`,
    );
    expect(habitRows).toHaveLength(1);
    expect(habitRows[0]?.name).toBe('Deep Reading');
    expect(habitRows[0]?.unit).toBe('pages');

    const sessionRows = await queryRows(
      page,
      `SELECT linked_habit_id, session_type FROM pomodoro_sessions WHERE session_type = 'focus'`,
    );
    expect(sessionRows).toHaveLength(1);
    expect(sessionRows[0]?.linked_habit_id).toBe(habitRows[0]?.id);
  });
});

test.describe('M2 — Workout starter templates, kg/lb unit switch & post-hoc set edit', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'workout');
    await clearDatabase(page);
    await goToTab(page, 'workout');
  });

  test('creates starter template, switches kg/lb unit, logs workout, and edits a set post-hoc', async ({
    page,
  }) => {
    // 1. All three starter templates are offered on an empty Workout screen.
    await expect(page.getByRole('button', { name: 'Start Full Body', exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect(
      page.getByRole('button', { name: 'Start Upper / Lower', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Start Push / Pull / Legs', exact: true }),
    ).toBeVisible();

    // Create the Full Body starter template.
    await page.getByRole('button', { name: 'Start Full Body', exact: true }).click();
    await expect(page.getByText('Full Body Foundation', { exact: true }).first()).toBeVisible({
      timeout: 10_000,
    });

    // 2. Switch training weight unit from kg to lb in Settings.
    await switchSection(page, 'overview');
    await page
      .getByRole('button', { name: /^(Open )?settings$/i })
      .first()
      .click();
    await expect(page.getByText('Theme and display', { exact: true })).toBeVisible({
      timeout: 10_000,
    });
    const lbButton = page.getByRole('button', { name: 'Training weight unit lb', exact: true });
    await lbButton.scrollIntoViewIfNeeded();
    await lbButton.click();
    await expect(
      page.getByText('Training weight unit set to lb. Existing logs stay unchanged.'),
    ).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Close settings' }).click();
    await switchSection(page, 'workout');

    // 3. Start the starter routine, log set 1 of Back Squat in lb, and finish early.
    await page.getByRole('button', { name: 'Start Full Body Foundation', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Complete set 1' })).toBeVisible({
      timeout: 10_000,
    });
    await page.getByRole('textbox', { name: 'Weight' }).fill('135');
    await page.getByRole('textbox', { name: 'Reps' }).fill('8');
    await page.getByRole('button', { name: 'Complete set 1' }).click();

    // Finish the workout early to save the logged set.
    await page.getByRole('button', { name: 'Finish workout', exact: true }).click();
    await expect(page.getByText('Save and finish', { exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await page.getByText('Save and finish', { exact: true }).click();
    await expect(page.getByText('Workout saved')).toBeVisible({ timeout: 10_000 });
    await page.getByText('Done', { exact: true }).click();

    // 4. Open History -> Session detail -> Edit Back Squat set 1 post-hoc.
    await page.getByRole('button', { name: 'History and insights' }).click();
    await expect(page.getByText('Recent sessions')).toBeVisible({ timeout: 10_000 });
    await page
      .getByLabel(/Open session from/)
      .first()
      .click();

    const detail = page.getByRole('dialog');
    await expect(detail.getByText('135 lb × 8')).toBeVisible({ timeout: 10_000 });

    await detail.getByRole('button', { name: 'Edit Back Squat set 1', exact: true }).click();
    await detail.getByRole('textbox', { name: 'Edit set 1 weight (lb)', exact: true }).fill('145');
    await detail.getByRole('textbox', { name: 'Edit set 1 reps', exact: true }).fill('10');
    await detail.getByRole('button', { name: 'Save', exact: true }).click();

    await expect(detail.getByText('145 lb × 10')).toBeVisible({ timeout: 10_000 });

    // Row oracle: verify updated set persisted in SQLite.
    const setRows = await queryRows(
      page,
      `SELECT weight, weight_unit, reps, completed
       FROM workout_session_sets
       WHERE set_number = 1 AND completed = 1`,
    );
    expect(setRows).toEqual([{ weight: 145, weight_unit: 'lb', reps: 10, completed: 1 }]);
  });
});
