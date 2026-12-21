import { test, expect, type Page } from './fixtures';
import { goToTab, sectionTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { fillRoutineName } from './helpers/forms';
import { switchSection } from './helpers/oracles';

/**
 * V2 Workout Gym regression suite (`EnergyArenaScreen` + `useRebootSession` +
 * `SettingsWorkoutSection`):
 *
 * 1. Routine building with 256-exercise quick-add + custom exercise distinction.
 * 2. 3D Exercise Library search, empty-search explanation + filter reset, and facets.
 * 3. Guided weighted strength session from seeded prescriptions + reload durability.
 * 4. Active live session persistence across studio tab switches + `beforeunload` guard.
 * 5. Modality-aware columns & SQLite persistence (`weighted_strength`, `bodyweight`, `timed`).
 * 6. Seeded timed exercise duration preservation and stepper adjustment.
 * 7. Settings Workout defaults (`effortScale` & `trainingWeightUnit`) persistence & sync outbox.
 */

const WORKOUT_PANEL = '#sh-section-panel-workout';

async function unloadIsGuarded(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
}

test.describe('Workout Gym V2', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'workout');
    await clearDatabase(page);
    await goToTab(page, 'workout');
  });

  test('builds a routine with quick-add library and custom exercises, distinguishing 3D-demo chips', async ({
    page,
  }) => {
    await fillRoutineName(page, 'Gym V2 Upper');
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });
    const exInput = dialog.getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', {
      exact: true,
    });
    await exInput.fill('Zebra Unilateral Finisher');

    // Quick-add a 3D library movement via the builder's search bar.
    await dialog
      .getByPlaceholder('Quick-add from 256 exercises...', { exact: true })
      .fill('Barbell Bench Press');
    await dialog.getByText('Barbell Bench Press', { exact: true }).first().click();
    await expect(exInput).toHaveValue('Zebra Unilateral Finisher, Barbell Bench Press');

    await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });

    const panel = page.locator(WORKOUT_PANEL);
    await expect(panel.getByText('Gym V2 Upper', { exact: true }).first()).toBeVisible();
    await expect(panel.getByText('2 exercises', { exact: true })).toBeVisible();
    // Catalog exercise exposes a 3D form inspection button; custom movement stays a plain chip.
    await expect(
      panel.getByRole('button', { name: 'Inspect 3D form for Barbell Bench Press', exact: true }),
    ).toBeVisible();
    await expect(panel.getByText('Zebra Unilateral Finisher', { exact: true })).toBeVisible();
    await expect(
      panel.getByRole('button', {
        name: 'Inspect 3D form for Zebra Unilateral Finisher',
        exact: true,
      }),
    ).toHaveCount(0);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await goToTab(page, 'workout');
    await expect(panel.getByText('Gym V2 Upper', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });

    const exercises = await queryRows(
      page,
      `SELECT name, sort_order FROM routine_exercises WHERE deleted_at IS NULL ORDER BY sort_order ASC`,
    );
    expect(exercises).toEqual([
      { name: 'Zebra Unilateral Finisher', sort_order: 0 },
      { name: 'Barbell Bench Press', sort_order: 1 },
    ]);
  });

  test('explains empty 3D Exercise Library searches and resets filters cleanly', async ({
    page,
  }) => {
    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByText('3D Exercise Library (256)', { exact: true }).click();

    const search = panel.getByPlaceholder(
      'Search 256 exercises (e.g. chest press, hack squat, rings, yoga)...',
      { exact: true },
    );
    await expect(search).toBeVisible({ timeout: 15_000 });

    await search.fill('Barbell Row');
    await expect(panel.getByText('Barbell Row', { exact: true }).first()).toBeVisible();

    await search.fill('zzzzzz');
    await expect(
      panel.getByText('No exercises match your current search and filters.', { exact: true }),
    ).toBeVisible();
    await panel.getByRole('button', { name: 'Reset All Filters', exact: true }).click();
    await expect(search).toHaveValue('');
    await expect(panel.getByText(/\(256 OF 256\)/)).toBeVisible();

    // Expand facet filters and verify narrowing + Clear filters.
    await panel
      .getByRole('button', { name: 'Toggle equipment, level, and style filters', exact: true })
      .click();
    await expect(panel.getByText('DIFFICULTY LEVEL', { exact: true })).toBeVisible();
    await panel.getByText('Beginner', { exact: true }).click();
    await expect(panel.getByText('Filters (1)', { exact: true })).toBeVisible();
    await panel.getByText('Clear filters', { exact: true }).click();
    await expect(panel.getByText(/\(256 OF 256\)/)).toBeVisible();
  });

  test('runs a guided strength session from seeded prescriptions and persists across reload', async ({
    page,
  }) => {
    const ts = '2026-10-18T09:00:00.000Z';
    await runSql(
      page,
      `INSERT INTO workout_routines (id, name, created_at, updated_at, deleted_at)
       VALUES ('wrk_gymv2_str', 'Strength Progress', '${ts}', '${ts}', NULL);
       INSERT INTO routine_exercises
         (id, routine_id, name, sort_order, catalog_exercise_id, modality, supports_external_load, created_at, updated_at, deleted_at)
       VALUES ('ex_gymv2_str', 'wrk_gymv2_str', 'Barbell Bench Press', 0, 'builtin_barbell_bench_press',
               'weighted_strength', 1, '${ts}', '${ts}', NULL);
       INSERT INTO routine_exercise_sets
         (id, exercise_id, set_number, target_load, target_reps_min, active_seconds, rest_seconds, created_at, updated_at, deleted_at)
       VALUES ('eset_gymv2_str_1', 'ex_gymv2_str', 1, 80, 8, 40, 60, '${ts}', '${ts}', NULL);`,
    );
    await returnToApp(page);
    await goToTab(page, 'workout');

    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();

    await expect(panel.getByText('Strength Progress', { exact: true })).toBeVisible();
    await expect(panel.getByText('0/1', { exact: true })).toBeVisible();
    await expect(panel.getByText('80', { exact: true })).toBeVisible();
    await expect(panel.getByText('8', { exact: true })).toBeVisible();

    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
    await expect(panel.getByText('1/1', { exact: true })).toBeVisible();
    await expect(panel.getByText(/640\s*kg/)).toBeVisible();

    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await expect(page.getByText('Strength Progress Crushed!', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await goToTab(page, 'workout');
    await expect(panel.getByText('1 session this week', { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    const logs = await queryRows(page, 'SELECT COUNT(*) AS count FROM workout_logs');
    expect(logs).toEqual([{ count: 1 }]);
    const sets = await queryRows(
      page,
      `SELECT e.exercise_name, s.set_number, s.weight, s.reps, s.weight_unit, s.completed
         FROM workout_session_sets s
         JOIN workout_session_exercises e ON e.id = s.session_exercise_id
        ORDER BY s.set_number ASC`,
    );
    expect(sets).toEqual([
      {
        exercise_name: 'Barbell Bench Press',
        set_number: 1,
        weight: 80,
        reps: 8,
        weight_unit: 'kg',
        completed: 1,
      },
    ]);
  });

  test('active live session survives studio tab switches and guards browser refresh', async ({
    page,
  }) => {
    await fillRoutineName(page, 'Tab Switch Day');
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });
    await dialog
      .getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', { exact: true })
      .fill('Barbell Bench Press');
    await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });

    const panel = page.locator(WORKOUT_PANEL);
    expect(await unloadIsGuarded(page)).toBe(false);

    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();
    await expect(panel.getByText('LIVE SESSION', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect.poll(() => unloadIsGuarded(page)).toBe(true);

    // Modify set 1 weight to 22.5 and complete it.
    await panel.getByRole('button', { name: 'Increase weight for set 1', exact: true }).click();
    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
    await expect(panel.getByText('1/3', { exact: true })).toBeVisible();

    // Switch away to Today and back to Workout without reloading: live session persists.
    await switchSection(page, 'overview');
    await sectionTab(page, 'Workout').click();
    await expect(panel.getByText('LIVE SESSION', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('1/3', { exact: true })).toBeVisible();
    await expect(panel.getByText('22.5', { exact: true })).toBeVisible();

    // Finishing clears the unsaved-draft unload guard.
    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();
    await expect.poll(() => unloadIsGuarded(page)).toBe(false);

    expect(
      await queryRows(
        page,
        'SELECT weight, reps, completed FROM workout_session_sets WHERE completed = 1',
      ),
    ).toEqual([{ weight: 22.5, reps: 10, completed: 1 }]);
  });

  test('renders modality-aware columns and persists weighted, bodyweight, and timed results', async ({
    page,
  }) => {
    const ts = '2026-10-18T09:00:00.000Z';
    await runSql(
      page,
      `INSERT INTO workout_routines (id, name, created_at, updated_at, deleted_at)
       VALUES ('wrk_mod', 'Modality Tour', '${ts}', '${ts}', NULL);
       INSERT INTO routine_exercises
         (id, routine_id, name, sort_order, catalog_exercise_id, modality, supports_external_load, created_at, updated_at, deleted_at)
       VALUES
         ('ex_mod_1', 'wrk_mod', 'Barbell Bench Press', 0, 'builtin_barbell_bench_press', 'weighted_strength', 1, '${ts}', '${ts}', NULL),
         ('ex_mod_2', 'wrk_mod', 'Push-up', 1, 'builtin_push_up', 'bodyweight', 0, '${ts}', '${ts}', NULL),
         ('ex_mod_3', 'wrk_mod', 'Plank', 2, 'builtin_plank', 'timed', 0, '${ts}', '${ts}', NULL);
       INSERT INTO routine_exercise_sets
         (id, exercise_id, set_number, target_load, target_reps_min, target_duration_seconds, active_seconds, rest_seconds, created_at, updated_at, deleted_at)
       VALUES
         ('eset_mod_1', 'ex_mod_1', 1, 60, 8, NULL, 30, 0, '${ts}', '${ts}', NULL),
         ('eset_mod_2', 'ex_mod_2', 1, NULL, 12, NULL, 30, 0, '${ts}', '${ts}', NULL),
         ('eset_mod_3', 'ex_mod_3', 1, NULL, NULL, 45, 45, 0, '${ts}', '${ts}', NULL);`,
    );
    await returnToApp(page);
    await goToTab(page, 'workout');

    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();

    // Only weighted_strength renders WEIGHT (KG); only timed renders SECONDS.
    await expect(panel.getByText('WEIGHT (KG)', { exact: true })).toHaveCount(1);
    await expect(panel.getByText('SECONDS', { exact: true })).toHaveCount(1);
    await expect(panel.getByText('REPS', { exact: true })).toHaveCount(2);
    await expect(panel.getByText('45s', { exact: true })).toBeVisible();

    // Adjust Plank duration by +5s -> 50s and complete all 3 sets.
    await panel.getByRole('button', { name: 'Increase duration for set 1', exact: true }).click();
    await expect(panel.getByText('50s', { exact: true })).toBeVisible();

    const completeButtons = panel.getByRole('button', { name: 'Complete set 1', exact: true });
    await expect(completeButtons).toHaveCount(3);
    for (let i = 0; i < 3; i += 1) {
      await completeButtons.first().click();
    }
    await expect(panel.getByText('3/3', { exact: true })).toBeVisible();

    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();

    const sets = await queryRows(
      page,
      `SELECT e.exercise_name, e.modality, s.weight, s.reps, s.duration_seconds, s.weight_unit, s.completed
         FROM workout_session_sets s
         JOIN workout_session_exercises e ON e.id = s.session_exercise_id
        ORDER BY e.exercise_name ASC`,
    );
    expect(sets).toEqual([
      {
        exercise_name: 'Barbell Bench Press',
        modality: 'weighted_strength',
        weight: 60,
        reps: 8,
        duration_seconds: null,
        weight_unit: 'kg',
        completed: 1,
      },
      {
        exercise_name: 'Plank',
        modality: 'timed',
        weight: null,
        reps: null,
        duration_seconds: 50,
        weight_unit: null,
        completed: 1,
      },
      {
        exercise_name: 'Push-up',
        modality: 'bodyweight',
        weight: null,
        reps: 12,
        duration_seconds: null,
        weight_unit: null,
        completed: 1,
      },
    ]);
  });

  test('Settings Workout defaults persist effort scale and weight unit across reload', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Open settings', exact: true }).click();
    const settingsPanel = page.locator('#sh-section-panel-settings');
    await expect(settingsPanel.getByText('Training preferences', { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    await settingsPanel.getByRole('button', { name: 'Set effort scale RPE', exact: true }).click();
    await expect(
      settingsPanel.getByText('Set effort scale set to RPE.', { exact: true }),
    ).toBeVisible();

    await settingsPanel
      .getByRole('button', { name: 'Training weight unit lb', exact: true })
      .click();
    await expect(
      settingsPanel.getByText('Training weight unit set to lb. Existing logs stay unchanged.', {
        exact: true,
      }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Close settings', exact: true }).click();

    const prefs = await queryRows(
      page,
      `SELECT value FROM app_meta WHERE key = 'workout_preferences'`,
    );
    expect(prefs).toHaveLength(1);
    expect(JSON.parse(String(prefs[0]?.value))).toMatchObject({
      effortScale: 'rpe',
      trainingWeightUnit: 'lb',
    });

    // Reload and verify live Arena session uses LB unit.
    await returnToApp(page);
    await goToTab(page, 'workout');
    await fillRoutineName(page, 'Imperial Press');
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });
    await dialog
      .getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', { exact: true })
      .fill('Barbell Bench Press');
    await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });

    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();
    await expect(panel.getByText('WEIGHT (LB)', { exact: true })).toBeVisible();

    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();

    const logged = await queryRows(
      page,
      'SELECT weight_unit FROM workout_session_sets WHERE completed = 1',
    );
    expect(logged).toEqual([{ weight_unit: 'lb' }]);
  });
});
