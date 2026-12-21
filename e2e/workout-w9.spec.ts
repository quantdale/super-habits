import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { fillRoutineName } from './helpers/forms';

/**
 * V2 Workout Arena layout, live set logger, session-local `+ Set`, non-blocking
 * rest bar, cancel/discard confirmation, and phone-width set-row fit regressions
 * (`EnergyArenaScreen` + `RebootSessionProvider`).
 */

const WORKOUT_PANEL = '#sh-section-panel-workout';

async function createRoutine(page: Page, name: string, exercises: string) {
  await fillRoutineName(page, name);
  const dialog = page.getByRole('dialog', { name: 'Create Routine' });
  await dialog
    .getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', { exact: true })
    .fill(exercises);
  await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 15_000 });
}

test.describe('W9 Workout (V2 Arena)', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'workout');
    await clearDatabase(page);
    await goToTab(page, 'workout');
  });

  test('arena landing orders header, weekly rhythm hero, and routine deck with one-tap start', async ({
    page,
  }) => {
    await createRoutine(page, 'Push Day', 'Barbell Bench Press');
    const panel = page.locator(WORKOUT_PANEL);

    const headerBox = await panel.getByText('Workout Arena', { exact: true }).boundingBox();
    const heroBox = await panel.getByText('WEEKLY RHYTHM', { exact: true }).boundingBox();
    const deckBox = await panel.getByText('YOUR ROUTINE DECK (1)', { exact: true }).boundingBox();

    expect(headerBox).not.toBeNull();
    expect(heroBox).not.toBeNull();
    expect(deckBox).not.toBeNull();
    expect(headerBox!.y).toBeLessThan(heroBox!.y);
    expect(heroBox!.y).toBeLessThan(deckBox!.y);

    // Hero primary CTA launches directly into the live session.
    await panel.getByRole('button', { name: 'Start Push Day', exact: true }).click();
    await expect(panel.getByText('LIVE SESSION', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('Push Day', { exact: true })).toBeVisible();
    await expect(panel.getByText('Barbell Bench Press', { exact: true })).toBeVisible();
  });

  test('in-session + Set persists in workout_session_sets without mutating the routine template', async ({
    page,
  }) => {
    const ts = '2026-10-18T09:00:00.000Z';
    await runSql(
      page,
      `INSERT INTO workout_routines (id, name, created_at, updated_at, deleted_at)
       VALUES ('wrk_addset', 'Add Set Day', '${ts}', '${ts}', NULL);
       INSERT INTO routine_exercises
         (id, routine_id, name, sort_order, modality, supports_external_load, created_at, updated_at, deleted_at)
       VALUES ('ex_addset', 'wrk_addset', 'Curl', 0, 'weighted_strength', 1, '${ts}', '${ts}', NULL);
       INSERT INTO routine_exercise_sets
         (id, exercise_id, set_number, target_load, target_reps_min, active_seconds, rest_seconds, created_at, updated_at, deleted_at)
       VALUES ('eset_addset_1', 'ex_addset', 1, 15, 10, 30, 60, '${ts}', '${ts}', NULL);`,
    );
    await returnToApp(page);
    await goToTab(page, 'workout');

    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();
    await expect(panel.getByText('0/1', { exact: true })).toBeVisible();

    await panel.getByRole('button', { name: '+ Set', exact: true }).click();
    await expect(panel.getByText('0/2', { exact: true })).toBeVisible();

    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
    await expect(panel.getByText('1/2', { exact: true })).toBeVisible();
    await expect(
      panel.getByRole('button', { name: 'Mark set 1 incomplete', exact: true }),
    ).toBeVisible();

    await panel.getByRole('button', { name: 'Skip rest timer', exact: true }).click();
    await panel.getByRole('button', { name: 'Complete set 2', exact: true }).click();
    await expect(panel.getByText('2/2', { exact: true })).toBeVisible();

    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();

    // Both session sets persisted with sequential numbering.
    expect(
      await queryRows(
        page,
        `SELECT s.set_number, s.weight, s.reps, s.completed
           FROM workout_session_sets s
           JOIN workout_session_exercises e ON e.id = s.session_exercise_id
          ORDER BY s.set_number ASC`,
      ),
    ).toEqual([
      { set_number: 1, weight: 15, reps: 10, completed: 1 },
      { set_number: 2, weight: 15, reps: 10, completed: 1 },
    ]);

    // The routine template still prescribes only 1 set.
    const prescribed = await queryRows(
      page,
      `SELECT COUNT(*) AS n FROM routine_exercise_sets WHERE deleted_at IS NULL`,
    );
    expect(Number(prescribed[0]?.n)).toBe(1);
  });

  test('set row controls fit inside the viewport without overlap at 360/375/390px', async ({
    page,
  }) => {
    await createRoutine(page, 'Fit Day', 'Barbell Bench Press');
    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();
    await expect(panel.getByRole('button', { name: 'Complete set 1', exact: true })).toBeVisible({
      timeout: 15_000,
    });

    for (const width of [360, 375, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const decW = await panel
        .getByRole('button', { name: 'Decrease weight for set 1', exact: true })
        .boundingBox();
      const incW = await panel
        .getByRole('button', { name: 'Increase weight for set 1', exact: true })
        .boundingBox();
      const decR = await panel
        .getByRole('button', { name: 'Decrease reps for set 1', exact: true })
        .boundingBox();
      const incR = await panel
        .getByRole('button', { name: 'Increase reps for set 1', exact: true })
        .boundingBox();
      const done = await panel
        .getByRole('button', { name: 'Complete set 1', exact: true })
        .boundingBox();

      for (const [name, box] of Object.entries({ decW, incW, decR, incR, done })) {
        expect(box, `${width}px: ${name} present`).not.toBeNull();
        expect(box!.x, `${width}px: ${name} left`).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width, `${width}px: ${name} right`).toBeLessThanOrEqual(width);
        expect(box!.height, `${width}px: ${name} height`).toBeGreaterThanOrEqual(24);
      }

      expect(decW!.x + decW!.width, `${width}px: decW < incW`).toBeLessThanOrEqual(incW!.x + 1);
      expect(incW!.x + incW!.width, `${width}px: incW < decR`).toBeLessThanOrEqual(decR!.x + 1);
      expect(decR!.x + decR!.width, `${width}px: decR < incR`).toBeLessThanOrEqual(incR!.x + 1);
      expect(incR!.x + incR!.width, `${width}px: incR < done`).toBeLessThanOrEqual(done!.x + 1);
    }
  });

  test('the rest timer bar stays non-overlapping above set rows, adjusts, and skips without logging twice', async ({
    page,
  }) => {
    await createRoutine(page, 'Rest Bar Day', 'Press');
    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();

    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
    const restBar = panel.getByText(/^REST \d\d:\d\d$/);
    await expect(restBar).toBeVisible();

    const restBox = await restBar.boundingBox();
    const exerciseBox = await panel.getByText('Press', { exact: true }).first().boundingBox();
    expect(restBox).not.toBeNull();
    expect(exerciseBox).not.toBeNull();
    // Telemetry rest bar sits cleanly in flow above the exercise cards.
    expect(restBox!.y + restBox!.height).toBeLessThanOrEqual(exerciseBox!.y + 2);

    await panel.getByRole('button', { name: 'Add 15 seconds rest', exact: true }).click();
    await expect(restBar).toBeVisible();
    await panel.getByRole('button', { name: 'Skip rest timer', exact: true }).click();
    await expect(restBar).toHaveCount(0);

    await panel.getByRole('button', { name: 'Complete set 2', exact: true }).click();
    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();

    const logsAfter = await queryRows(page, 'SELECT COUNT(*) AS n FROM workout_logs');
    expect(Number(logsAfter[0]?.n)).toBe(1);
  });
});
