import { test, expect } from './fixtures';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { goToTab, openNewTodoModal, sectionTab, submitTodoModal } from './helpers/navigation';
import { switchSection } from './helpers/oracles';
import { clickCaloriesAddEntry, fillCaloriesMacros } from './helpers/forms';
import { installClock } from './helpers/clock';

/**
 * M2 Core Experience E2E contract on V2 Living Sanctuary.
 *
 * Covers the four core M2 pillars end-to-end with UI + SQLite row oracles:
 *  1. Focus Option A: wall-clock countdown & boot-time expired-timer
 *     reconciliation (`reconcilePomodoroActiveTimerAtBoot`), plus paused timer
 *     non-completion across elapsed wall-clock time and reload.
 *  2. Nutrition: tab/heading identity + meal logging with exact SQLite macros.
 *  3. Habits & Focus: optional `unit` creation/display on Habits + Task-to-Focus
 *     linkage persisting into `pomodoro_sessions`.
 *  4. Workout: starter templates, `kg`/`lb` weight unit switch in Settings,
 *     live set adjustment & completion in `lb`, and SQLite `workout_session_sets`
 *     row oracle.
 */

test.describe('M2 — Focus Option A wall-clock & pause persistence', () => {
  test('wall-clock countdown advances across tab switches and boot reconciliation completes expired timers once', async ({
    page,
  }) => {
    const startWallClock = new Date('2026-08-10T09:00:00.000Z');
    await installClock(page, startWallClock);
    await goToTab(page, 'pomodoro');
    await clearDatabase(page);
    await goToTab(page, 'pomodoro');

    const panel = page.locator('#sh-section-panel-pomodoro');
    // Start a default 25-minute focus session and prove wall-clock survival across studio switches.
    await panel.getByRole('button', { name: 'Start', exact: true }).click();
    await expect(panel.getByRole('button', { name: 'Pause', exact: true })).toBeVisible({
      timeout: 5_000,
    });

    await switchSection(page, 'overview');
    await page.clock.fastForward(5 * 60 * 1000);
    await switchSection(page, 'pomodoro');
    await expect(panel.getByText(/^(19|20):\d{2}$/)).toBeVisible({ timeout: 5_000 });

    // Seed an active running timer intent in app_meta whose deadline has passed,
    // then reload to prove AppProviders' Option A boot reconciliation logs it once.
    const expiredIntent = JSON.stringify({
      startedAtIso: '2026-08-10T08:00:00.000Z',
      runningDeadlineIso: '2026-08-10T08:25:00.000Z',
      mode: 'focus',
      totalSeconds: 1500,
      completedFocus: 0,
      notificationId: null,
      pausedRemainingSeconds: null,
      state: 'running',
    });
    await runSql(
      page,
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('pomodoro.active_timer', '${expiredIntent}')`,
    );
    await returnToApp(page);
    await goToTab(page, 'pomodoro');

    await expect(panel.getByText('25m logged today', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await panel.getByRole('button', { name: 'History, 25m logged today', exact: true }).click();
    await expect(panel.getByText('25m', { exact: true }).first()).toBeVisible();

    // The live V2 session is a separate record: it is recovered still running,
    // and the reload that reconciled the legacy timer did not log it.
    await expect(panel.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
    await expect(panel.getByText(/^(19|20):\d{2}$/)).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT session_type, duration_seconds FROM pomodoro_sessions WHERE session_type = 'focus'`,
    );
    expect(rows).toHaveLength(1);
    expect(Number(rows[0]?.duration_seconds)).toBe(1500);
  });

  test('paused timer does NOT falsely complete across elapsed wall-clock time or reload', async ({
    page,
  }) => {
    const startWallClock = new Date('2026-08-10T10:00:00.000Z');
    await installClock(page, startWallClock);
    await goToTab(page, 'pomodoro');
    await clearDatabase(page);
    await goToTab(page, 'pomodoro');

    const panel = page.locator('#sh-section-panel-pomodoro');
    await panel.getByRole('button', { name: 'Start', exact: true }).click();
    await expect(panel.getByRole('button', { name: 'Pause', exact: true })).toBeVisible({
      timeout: 5_000,
    });

    // Run 2 minutes, then pause.
    await page.clock.fastForward(2 * 60 * 1000);
    await panel.getByRole('button', { name: 'Pause', exact: true }).click();
    await expect(panel.getByRole('button', { name: 'Resume', exact: true })).toBeVisible({
      timeout: 5_000,
    });

    // Jump wall-clock 60 minutes forward while paused: countdown must stay frozen at ~23:00.
    await page.clock.fastForward(60 * 60 * 1000);
    await expect(panel.getByText(/^(22|23):\d{2}$/)).toBeVisible({ timeout: 5_000 });
    const pausedAt = panel.getByText(/^Paused, (23:00|22:\d{2}) left$/);
    await expect(pausedAt).toBeVisible();
    const frozen = (await pausedAt.textContent()) ?? '';

    // Also prove boot-time Option A reconciliation never auto-completes a paused intent on reload.
    const pausedIntent = JSON.stringify({
      startedAtIso: '2026-08-10T10:00:00.000Z',
      mode: 'focus',
      totalSeconds: 1500,
      completedFocus: 0,
      notificationId: null,
      pausedRemainingSeconds: 1380,
      state: 'paused',
    });
    await runSql(
      page,
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('pomodoro.active_timer', '${pausedIntent}')`,
    );
    await returnToApp(page);
    await goToTab(page, 'pomodoro');
    await expect(panel.getByText('0m logged today', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    // The paused V2 session is recovered at the same frozen time.
    await expect(panel.getByText(frozen, { exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();

    const rows = await queryRows(page, 'SELECT COUNT(*) AS n FROM pomodoro_sessions');
    expect(Number(rows[0]?.n ?? 0)).toBe(0);
  });
});

test.describe('M2 — Nutrition rename & meal macro logging', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'calories');
    await clearDatabase(page);
    await goToTab(page, 'calories');
  });

  test('shows Nutrition tab/heading and logs a meal with exact persisted macros', async ({
    page,
  }) => {
    // User-facing rename: rail tab reads "Nutrition", so does the screen heading.
    await expect(sectionTab(page, 'Nutrition')).toBeVisible();
    await expect(
      page
        .locator('#sh-section-panel-calories')
        .getByRole('heading', { name: 'Nutrition', exact: true })
        .first(),
    ).toBeVisible();

    // (5*4) + ((20-0)*4) + (10*9) = 20 + 80 + 90 = 190 kcal.
    await fillCaloriesMacros(page, 'Protein oats', '5', '20', '10', '0');
    await clickCaloriesAddEntry(page);
    await expect(page.getByText('Protein oats', { exact: true }).first()).toBeVisible({
      timeout: 10_000,
    });

    const rows = await queryRows(
      page,
      `SELECT food_name, calories, protein, carbs, fats, fiber FROM calorie_entries WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([
      {
        food_name: 'Protein oats',
        calories: 190,
        protein: 5,
        carbs: 20,
        fats: 10,
        fiber: 0,
      },
    ]);
  });
});

test.describe('M2 — Habits optional unit & Focus session linkage', () => {
  test('creates a habit with an optional unit and logs a task-linked Focus session', async ({
    page,
  }) => {
    await installClock(page, new Date('2026-08-10T12:00:00.000Z'));
    await goToTab(page, 'habits');
    await clearDatabase(page);
    await goToTab(page, 'habits');

    // Open New Habit modal and fill name + target + optional unit.
    const habitsPanel = page.locator('#sh-section-panel-habits');
    await habitsPanel.getByRole('button', { name: 'New Habit', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'New Habit' });
    await dialog.getByLabel('Habit name').fill('Deep Reading');
    await dialog.getByLabel('Daily target value').fill('1');
    await dialog.getByLabel('Unit label').fill('pages');
    await dialog.getByRole('button', { name: 'Create Habit', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 10_000 });

    // Habit is visible with its name and optional unit.
    await expect(habitsPanel.getByText('Deep Reading', { exact: true }).first()).toBeVisible({
      timeout: 10_000,
    });
    await expect(habitsPanel.getByText(/0\/1 pages/i).first()).toBeVisible();

    // Create an open task and choose it for Focus.
    await switchSection(page, 'todos');
    await openNewTodoModal(page);
    await page.getByPlaceholder('Add a task...', { exact: true }).fill('Read chapter 4');
    await submitTodoModal(page, { waitForClose: true });

    await switchSection(page, 'pomodoro');
    const focusPanel = page.locator('#sh-section-panel-pomodoro');
    await focusPanel.getByRole('button', { name: 'Choose a task', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Choose a task' })
      .getByRole('radio', { name: 'Read chapter 4', exact: true })
      .click();
    await expect(
      focusPanel.getByRole('button', { name: 'Change task, now Read chapter 4', exact: true }),
    ).toBeVisible();

    // Log a 25m focus block credited to the task.
    await focusPanel.getByRole('button', { name: 'Log 25m', exact: true }).click();
    const continueBtn = page.getByRole('button', { name: 'Continue', exact: true }).first();
    await expect(continueBtn).toBeVisible({ timeout: 10_000 });
    await continueBtn.click();

    const habitRows = await queryRows(
      page,
      `SELECT id, name, unit FROM habits WHERE deleted_at IS NULL`,
    );
    expect(habitRows).toHaveLength(1);
    expect(habitRows[0]?.name).toBe('Deep Reading');
    expect(habitRows[0]?.unit).toBe('pages');

    const sessionRows = await queryRows(
      page,
      `SELECT linked_todo_title, duration_seconds, session_type FROM pomodoro_sessions WHERE session_type = 'focus'`,
    );
    expect(sessionRows).toHaveLength(1);
    expect(sessionRows[0]?.linked_todo_title).toBe('Read chapter 4');
    expect(Number(sessionRows[0]?.duration_seconds)).toBe(1500);
  });
});

test.describe('M2 — Workout starter templates, kg/lb unit switch & live set logging', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'workout');
    await clearDatabase(page);
    await goToTab(page, 'workout');
  });

  test('creates starter template, switches kg/lb unit, and logs weighted set in lb', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const workoutPanel = page.locator('#sh-section-panel-workout');
    // 1. All three starter templates are offered on an empty Workout Arena screen.
    await expect(workoutPanel.getByText('Upper Body Ignite', { exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect(workoutPanel.getByText('Full Body Kinetic', { exact: true })).toBeVisible();
    await expect(workoutPanel.getByText('Sunlit Mobility Flow', { exact: true })).toBeVisible();

    // Add Full Body Kinetic starter routine to the deck (2nd starter card).
    await workoutPanel.getByRole('button', { name: 'Add to My Deck', exact: true }).nth(1).click();
    await expect(workoutPanel.getByText('YOUR ROUTINE DECK (1)', { exact: true })).toBeVisible({
      timeout: 10_000,
    });

    // 2. Switch training weight unit from kg to lb in Settings.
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
    await page.getByRole('button', { name: 'Close settings', exact: true }).click();
    await expect(workoutPanel.getByText('Full Body Kinetic', { exact: true }).first()).toBeVisible({
      timeout: 10_000,
    });

    // 3. Launch live session, confirm WEIGHT (LB) header, step weight + reps on set 1, complete set 1, finish.
    await workoutPanel
      .getByRole('button', { name: 'Launch Live Session', exact: true })
      .first()
      .click();
    await expect(workoutPanel.getByText('WEIGHT (LB)', { exact: true }).first()).toBeVisible({
      timeout: 10_000,
    });
    await workoutPanel
      .getByRole('button', { name: 'Increase weight for set 1', exact: true })
      .first()
      .click();
    await workoutPanel
      .getByRole('button', { name: 'Increase reps for set 1', exact: true })
      .first()
      .click();
    await workoutPanel.getByRole('button', { name: 'Complete set 1', exact: true }).first().click();

    await workoutPanel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    const lockInBtn = page.getByRole('button', { name: 'Lock In Gains', exact: true }).first();
    await expect(lockInBtn).toBeVisible({ timeout: 25_000 });
    await lockInBtn.click();

    // Row oracle: verify completed set persisted in SQLite with lb unit and adjusted weight/reps (20 + 2.5 = 22.5, 10 + 1 = 11).
    const setRows = await queryRows(
      page,
      `SELECT weight, weight_unit, reps, completed
       FROM workout_session_sets
       WHERE set_number = 1 AND completed = 1`,
    );
    expect(setRows).toEqual([{ weight: 22.5, weight_unit: 'lb', reps: 11, completed: 1 }]);
  });
});
