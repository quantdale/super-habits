import { test, expect } from './fixtures';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { goToTab } from './helpers/navigation';

/**
 * Exercise identity & workout window attribution on live V2 (`EnergyArenaScreen`
 * + `useRebootData.completeWorkout`).
 *
 * 1. Completing a live session for a routine containing a custom/catalog exercise
 *    preserves its `catalog_exercise_id`, `exercise_name`, `modality`, `unilateral`,
 *    and `supports_external_load` onto `workout_session_exercises` alongside
 *    historical session snapshots for the same `catalog_exercise_id`.
 * 2. The Workout Arena weekly rhythm hero accurately counts logs inside the 7-day
 *    window (`sessions this week`) vs the 28-day window (`in last 28d`), excluding
 *    logs older than 28 days.
 */

const WORKOUT_PANEL = '#sh-section-panel-workout';

test.beforeEach(async ({ page }) => {
  await goToTab(page, 'workout');
  await clearDatabase(page);
});

test('preserves custom exercise catalog_exercise_id across sessions and buckets 7d vs 28d progress accurately', async ({
  page,
}) => {
  const now = Date.now();
  const isoDaysAgo = (days: number) => new Date(now - days * 24 * 60 * 60 * 1000).toISOString();
  const recentIso = isoDaysAgo(2); // inside 7d and 28d
  const midIso = isoDaysAgo(14); // outside 7d, inside 28d
  const oldIso = isoDaysAgo(40); // outside 28d

  await runSql(
    page,
    `INSERT INTO custom_exercises
       (id, name, primary_area, secondary_areas, modality, unilateral, supports_external_load, created_at, updated_at)
     VALUES ('cex_1', 'Cable Curl', 'arms', '[]', 'weighted_strength', 1, 1, '${midIso}', '${recentIso}');
     INSERT INTO workout_routines (id, name, created_at, updated_at, deleted_at)
     VALUES ('wrk_1', 'Arm Focus', '${oldIso}', '${recentIso}', NULL);
     INSERT INTO routine_exercises
       (id, routine_id, name, sort_order, catalog_exercise_id, modality, unilateral, supports_external_load, created_at, updated_at, deleted_at)
     VALUES ('ex_1', 'wrk_1', 'Cable Curl', 0, 'cex_1', 'weighted_strength', 1, 1, '${recentIso}', '${recentIso}', NULL);
     INSERT INTO routine_exercise_sets
       (id, exercise_id, set_number, target_load, target_reps_min, active_seconds, rest_seconds, created_at, updated_at, deleted_at)
     VALUES ('eset_1', 'ex_1', 1, 20, 8, 30, 60, '${recentIso}', '${recentIso}', NULL);
     INSERT INTO workout_logs (id, routine_id, routine_name, completed_at, created_at)
     VALUES
       ('wrk_log_old', 'wrk_1', 'Arm Focus', '${oldIso}', '${oldIso}'),
       ('wrk_log_mid', 'wrk_1', 'Arm Focus', '${midIso}', '${midIso}'),
       ('wrk_log_recent', 'wrk_1', 'Arm Focus', '${recentIso}', '${recentIso}');
     INSERT INTO workout_session_exercises
       (id, log_id, exercise_name, sets_completed, catalog_exercise_id, modality, created_at)
     VALUES
       ('wsex_prev', 'wrk_log_mid', 'Cable Biceps Curl', 1, 'cex_1', 'weighted_strength', '${midIso}');
     INSERT INTO workout_session_sets
       (id, session_exercise_id, set_number, weight, weight_unit, reps, completed, created_at)
     VALUES
       ('sset_prev', 'wsex_prev', 1, 15, 'kg', 8, 1, '${midIso}');`,
  );
  await returnToApp(page);
  await goToTab(page, 'workout');

  const panel = page.locator(WORKOUT_PANEL);
  // Before logging today: 1 session in last 7d, 2 in last 28d (40d-old log excluded).
  await expect(panel.getByText('1 session this week', { exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await expect(panel.getByText('2 in last 28d', { exact: true })).toBeVisible();

  // Log a fresh session for the renamed custom exercise.
  await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();
  await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
  await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
  await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();

  await expect(panel.getByText('2 sessions this week', { exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await expect(panel.getByText('3 in last 28d', { exact: true })).toBeVisible();

  // Both historical ("Cable Biceps Curl") and new ("Cable Curl") session exercises
  // share the stable catalog_exercise_id = 'cex_1' identity.
  const rows = await queryRows(
    page,
    `SELECT e.exercise_name, e.catalog_exercise_id, e.modality, s.weight, s.reps
       FROM workout_session_exercises e
       JOIN workout_session_sets s ON s.session_exercise_id = e.id
      WHERE e.catalog_exercise_id = 'cex_1'
      ORDER BY s.weight ASC`,
  );
  expect(rows).toEqual([
    {
      exercise_name: 'Cable Biceps Curl',
      catalog_exercise_id: 'cex_1',
      modality: 'weighted_strength',
      weight: 15,
      reps: 8,
    },
    {
      exercise_name: 'Cable Curl',
      catalog_exercise_id: 'cex_1',
      modality: 'weighted_strength',
      weight: 20,
      reps: 8,
    },
  ]);
});
