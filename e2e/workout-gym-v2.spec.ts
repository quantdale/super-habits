import { test, expect } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { fillRoutineName } from './helpers/forms';

async function tomorrowDateKey(page: Parameters<typeof goToTab>[0]): Promise<string> {
  return page.evaluate(() => {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  });
}

async function currentWeekdayName(page: Parameters<typeof goToTab>[0]): Promise<string> {
  return page.evaluate(() => {
    const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    return names[(new Date().getDay() + 6) % 7];
  });
}

test.describe('Workout Gym V2', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'workout');
    await clearDatabase(page);
    await goToTab(page, 'workout');
  });

  test('builds a catalog routine with prescriptions and a custom exercise', async ({ page }) => {
    await fillRoutineName(page, 'Gym V2 Upper');
    await page.getByText('Add routine', { exact: true }).click();
    await page.getByText('Gym V2 Upper', { exact: true }).first().click();

    const builder = page.getByRole('dialog');
    await builder.getByText('Choose from exercise library', { exact: true }).click();
    const picker = page.getByRole('dialog').last();
    await picker.getByRole('button', { name: 'Add Barbell Bench Press' }).click();
    await expect(builder.getByText('Barbell Bench Press', { exact: true })).toBeVisible();
    const startButton = builder.getByRole('button', { name: 'Start workout', exact: true });
    await expect(startButton).toBeVisible();
    const startBox = await startButton.boundingBox();
    const viewport = page.viewportSize();
    expect(startBox).not.toBeNull();
    expect((startBox?.y ?? Number.POSITIVE_INFINITY) + (startBox?.height ?? 0)).toBeLessThanOrEqual(
      viewport?.height ?? 0,
    );

    await builder.getByRole('textbox', { name: 'Active (seconds)' }).fill('5');
    await builder.getByRole('textbox', { name: 'Target reps min' }).fill('8');
    await builder.getByRole('textbox', { name: 'Target reps max' }).fill('10');
    await builder.getByRole('button', { name: 'Linear', exact: true }).click();
    await builder
      .getByRole('textbox', { name: 'Barbell Bench Press progression increment' })
      .fill('2.5');
    await builder.getByRole('textbox', { name: 'Target load' }).fill('60');
    await expect(builder.getByRole('textbox', { name: 'Target reps min' })).toHaveValue('8');

    await builder.getByText('Choose from exercise library', { exact: true }).click();
    const customPicker = page.getByRole('dialog').last();
    await customPicker.getByPlaceholder('Cable press variation').fill('Cable Y Raise');
    await customPicker
      .getByRole('textbox', { name: 'Custom exercise primary area' })
      .fill('shoulders');
    await customPicker.getByRole('textbox', { name: 'Custom exercise equipment' }).fill('cable');
    await customPicker.getByText('Create and add', { exact: true }).click();

    await expect(builder.getByText('Cable Y Raise', { exact: true })).toBeVisible();
    await builder.getByLabel('Move Cable Y Raise up').click();
    await builder.getByLabel('Move Cable Y Raise down').click();
    await builder.getByLabel('Close').click();
    await expect(page.getByRole('dialog')).not.toBeVisible();

    await page.getByText('Plan week', { exact: true }).click();
    const plan = page.getByRole('dialog');
    await expect(plan.getByText('Plan your week', { exact: true })).toBeVisible();
    const weekday = await currentWeekdayName(page);
    await plan
      .getByText(weekday, { exact: true })
      .locator('..')
      .getByRole('button', { name: `${weekday} Gym V2 Upper`, exact: true })
      .click();
    await plan.getByLabel('Close').click();

    await expect(page.getByText('Gym V2 Upper', { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Start today's workout", { exact: true })).toBeVisible();
  });

  test('explains empty exercise searches and keeps planning controls touchable', async ({
    page,
  }) => {
    await fillRoutineName(page, 'Picker ergonomics');
    await page.getByText('Add routine', { exact: true }).click();
    await page.getByText('Picker ergonomics', { exact: true }).first().click();

    const builder = page.getByRole('dialog').filter({ hasText: 'Routine builder' });
    await builder.getByText('Choose from exercise library', { exact: true }).click();
    const picker = page.getByRole('dialog').last();
    const search = picker.getByRole('textbox', { name: 'Exercise library search' });

    await search.fill('row');
    await expect(
      picker.getByRole('button', { name: 'Add Barbell Row', exact: true }),
    ).toBeVisible();
    await expect(picker.getByRole('button', { name: 'treadmill', exact: true })).not.toBeVisible();

    await search.fill('zzzzzz');
    await expect(picker.getByText('No matching exercises', { exact: true })).toBeVisible();
    await expect(
      picker.getByRole('button', { name: 'Reset exercise filters', exact: true }),
    ).toBeVisible();
    await picker.getByRole('button', { name: 'Reset exercise filters', exact: true }).click();
    await expect(
      picker.getByRole('button', { name: 'Add Barbell Bench Press', exact: true }),
    ).toBeVisible();

    await picker.getByLabel('Close').click();
    await builder.getByLabel('Close').click();
    const weekRest = page.getByRole('button', { name: 'Monday rest', exact: true });
    const weekBox = await weekRest.boundingBox();
    // Chips follow the documented compact chip rule (WM2.2):
    // minHeight = size.touchTargetMin - 4 = 40.
    expect(weekBox?.width ?? 0).toBeGreaterThanOrEqual(40);
    expect(weekBox?.height ?? 0).toBeGreaterThanOrEqual(40);
    await page.getByText('Plan week', { exact: true }).click();
    const plan = page.getByRole('dialog');
    const mondayRest = plan.getByRole('button', { name: 'Monday rest', exact: true });
    // The modal opens with a scale animation. Actionability waits for stable
    // geometry without activating the control or loosening the 40px oracle.
    await mondayRest.click({ trial: true });
    const box = await mondayRest.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(40);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(40);
  });

  test('reschedules today without changing the recurring week', async ({ page }) => {
    await fillRoutineName(page, 'Reschedule Day');
    await page.getByText('Add routine', { exact: true }).click();
    await page.getByText('Reschedule Day', { exact: true }).first().click();
    const builder = page.getByRole('dialog');
    await builder.getByLabel('Close').click();

    await page.getByText('Change today', { exact: true }).click();
    const override = page.getByRole('dialog');
    await override.getByText('Reschedule Day', { exact: true }).click();
    await expect(page.getByText('Reschedule Day', { exact: true }).first()).toBeVisible();

    await page.getByText('Move workout to another day', { exact: true }).click();
    const target = await tomorrowDateKey(page);
    const move = page.getByRole('dialog');
    await move.getByRole('textbox', { name: 'New date' }).fill(target);
    await move.getByRole('button', { name: 'Move workout', exact: true }).click();

    // Scope to the Workout schedule panel — on days with no habits the
    // (hidden) Overview habits card can also render the phrase 'Rest day'.
    const restPanel = page.getByText(
      'Recover, or start any routine below — your weekly plan stays unchanged.',
    );
    await expect(restPanel).toBeVisible();
    await expect(restPanel.locator('xpath=..')).toContainText('Rest day');
    await page.getByText('Plan week', { exact: true }).click();
    const plan = page.getByRole('dialog');
    await expect(plan.getByRole('button', { name: /Reschedule Day$/ }).first()).not.toHaveAttribute(
      'aria-selected',
      'true',
    );
    await plan.getByLabel('Close').click();

    // Row oracle: two date overrides exist — a rest day on the source date and
    // the moved workout on the target date.
    const overrides = await queryRows(
      page,
      `SELECT o.date_key, o.override_kind, r.name AS routine_name
       FROM workout_schedule_overrides o
       LEFT JOIN workout_routines r ON r.id = o.routine_id
       WHERE o.deleted_at IS NULL ORDER BY o.date_key ASC`,
    );
    expect(overrides).toHaveLength(2);
    expect(overrides[0]?.override_kind).toBe('rest');
    expect(overrides[1]?.override_kind).toBe('workout');
    expect(overrides[1]?.routine_name).toBe('Reschedule Day');
  });

  test('runs a guided strength set, records a PR, and survives reload', async ({ page }) => {
    await fillRoutineName(page, 'Strength Progress');
    await page.getByText('Add routine', { exact: true }).click();
    await page.getByText('Strength Progress', { exact: true }).first().click();
    const builder = page.getByRole('dialog');
    await builder.getByText('Choose from exercise library', { exact: true }).click();
    await page
      .getByRole('dialog')
      .last()
      .getByRole('button', { name: 'Add Barbell Bench Press' })
      .click();
    await builder.getByRole('textbox', { name: 'Active (seconds)' }).fill('5');
    await builder.getByRole('textbox', { name: 'Target reps min' }).fill('8');
    await builder.getByRole('textbox', { name: 'Target reps max' }).fill('10');
    await builder.getByRole('button', { name: 'Linear', exact: true }).click();
    await builder
      .getByRole('textbox', { name: 'Barbell Bench Press progression increment' })
      .fill('2.5');
    await expect(builder.getByRole('textbox', { name: 'Active (seconds)' })).toHaveValue('5');
    await builder.getByLabel('Close').click();
    await page.getByText('Strength Progress', { exact: true }).first().click();
    const persistedBuilder = page.getByRole('dialog');
    await persistedBuilder.getByText('Barbell Bench Press', { exact: true }).click();
    await expect(
      persistedBuilder.getByRole('textbox', {
        name: 'Barbell Bench Press progression increment',
      }),
    ).toHaveValue('2.5');
    await expect(persistedBuilder.getByRole('textbox', { name: 'Active (seconds)' })).toHaveValue(
      '5',
    );
    await persistedBuilder.getByText('Start workout', { exact: true }).click();

    await expect(page.getByRole('button', { name: 'Complete set 1' })).toBeVisible();
    await expect(page.getByText('Progression guidance', { exact: true })).toBeVisible();
    const strengthWeight = page.getByRole('textbox', { name: 'Weight' });
    await strengthWeight.fill('75');
    await strengthWeight.fill('80');
    await expect(strengthWeight).toHaveValue('80');
    await page.getByRole('textbox', { name: 'Reps' }).fill('8');
    await page.getByText('Start', { exact: true }).first().click();
    await page.getByRole('button', { name: 'Complete set 1' }).click();
    await expect(page.getByText('Workout complete!')).toBeVisible({ timeout: 15_000 });
    await page.getByLabel('Notes (optional)').fill('Gym V2 strength session');
    await page.getByText('Save and finish', { exact: true }).click();
    await expect(page.getByText('Workout saved')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('New personal records')).toBeVisible();
    await page.getByRole('button', { name: 'Done', exact: true }).click();

    await page.getByRole('button', { name: 'History and insights' }).click();
    await expect(page.getByText('Recent sessions')).toBeVisible();
    await page
      .getByLabel(/Open session from/)
      .first()
      .click();
    const detail = page.getByRole('dialog');
    await expect(detail.getByText('Barbell Bench Press', { exact: true }).first()).toBeVisible();
    await expect(detail.getByText(/80\s*(?:kg|lb)\s*×\s*8/)).toBeVisible();
    await expect(detail.getByText(/est\. 1RM 101/).first()).toBeVisible();

    await page.reload();
    await page.waitForLoadState('load');
    await goToTab(page, 'workout');
    await page.getByRole('button', { name: 'History and insights' }).click();

    // Row oracle: exactly one completed log persisted with the guided set.
    const logs = await queryRows(page, `SELECT COUNT(*) AS count FROM workout_logs`);
    expect(logs).toEqual([{ count: 1 }]);
    const sets = await queryRows(
      page,
      `SELECT e.exercise_name, s.set_number, s.weight, s.reps, s.completed
       FROM workout_session_sets s
       JOIN workout_session_exercises e ON e.id = s.session_exercise_id
       ORDER BY s.set_number ASC`,
    );
    expect(sets).toEqual([
      { exercise_name: 'Barbell Bench Press', set_number: 1, weight: 80, reps: 8, completed: 1 },
    ]);
  });

  test('resumes an interrupted guided session with entered measurements', async ({ page }) => {
    await fillRoutineName(page, 'Draft Resume');
    await page.getByText('Add routine', { exact: true }).click();
    await page.getByText('Draft Resume', { exact: true }).first().click();

    const builder = page.getByRole('dialog').filter({ hasText: 'Routine builder' });
    await builder.getByText('Choose from exercise library', { exact: true }).click();
    await page
      .getByRole('dialog')
      .last()
      .getByRole('button', { name: 'Add Barbell Bench Press' })
      .click();
    await builder.getByRole('textbox', { name: 'Active (seconds)' }).fill('5');
    await builder.getByRole('textbox', { name: 'Target reps min' }).fill('6');
    await builder.getByRole('textbox', { name: 'Target reps max' }).fill('8');
    await builder.getByLabel('Close').click();

    await page.getByText('Draft Resume', { exact: true }).first().click();
    await page.getByRole('dialog').getByText('Start workout', { exact: true }).click();
    await expect(page.getByRole('button', { name: 'Complete set 1' })).toBeVisible();
    await page.getByRole('textbox', { name: 'Weight' }).fill('70');
    await page.getByRole('textbox', { name: 'Reps' }).fill('8');
    await page.getByText('Start', { exact: true }).first().click();
    // Durability readiness contract: `handleStart` presents the running state
    // only after the resume draft write settles, and the Work timer line is
    // rendered solely from that running state (`isRunning && isActive`) —
    // waiting for it proves the draft is durable before the reload below.
    // ('Skip set' is NOT such a signal: it renders on `isActive` alone — the
    // current phase kind — and is visible before Start is ever pressed.)
    await expect(page.getByText(/Work timer/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Skip set' })).toBeVisible();

    // Durability contract: the running UI is presented only after the resume
    // draft is committed, so this reload (the interruption) can no longer
    // destroy an in-flight write. Before the fix the page tore down ~40ms
    // after Start while the draft write was still crossing the async SQLite
    // bridge, silently losing the session and its entered measurements.
    await page.reload();
    await page.waitForLoadState('load');
    await goToTab(page, 'workout');
    await expect(page.getByText('Session in progress', { exact: true })).toBeVisible();

    // Row-level oracle at the reload boundary: the recovered draft carries
    // the entered measurements, and no completed log exists yet.
    const draftRows = await queryRows(
      page,
      `SELECT value FROM app_meta WHERE key = 'workout.active_session_draft'`,
    );
    expect(draftRows).toHaveLength(1);
    const draft = JSON.parse(String(draftRows[0]?.value)) as {
      enteredSets?: Record<string, { weight: string; reps: string }>;
    };
    expect(draft.enteredSets?.['0']?.weight).toBe('70');
    expect(draft.enteredSets?.['0']?.reps).toBe('8');
    // `workout_logs` is a hard-delete table with no `deleted_at` column.
    const prematureLogs = await queryRows(page, `SELECT COUNT(*) AS count FROM workout_logs`);
    expect(prematureLogs).toEqual([{ count: 0 }]);

    // The harness navigation above is itself a second interruption of the
    // live session: coming back must offer the same recoverable session
    // (slow initialization must not claim an empty state).
    await goToTab(page, 'workout');
    await expect(page.getByText('Session in progress', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Resume workout · Draft Resume' }).click();
    await expect(page.getByRole('textbox', { name: 'Weight' })).toHaveValue('70');
    await expect(page.getByRole('textbox', { name: 'Reps' })).toHaveValue('8');
    await page.getByRole('button', { name: 'Skip set' }).click();
    await expect(page.getByText('Workout complete!')).toBeVisible();
    await page.getByText('Save and finish', { exact: true }).click();
    await expect(page.getByText('Workout saved')).toBeVisible({ timeout: 10_000 });

    // Exactly one completed log, the entered measurements preserved on the
    // durable set row, and the resume draft retired (no duplicate session can
    // be created from a stale draft).
    const logs = await queryRows(page, `SELECT COUNT(*) AS count FROM workout_logs`);
    expect(logs).toEqual([{ count: 1 }]);
    const sets = await queryRows(
      page,
      `SELECT s.weight, s.reps, s.completed
       FROM workout_session_sets s
       ORDER BY s.set_number ASC`,
    );
    expect(sets).toEqual([{ weight: 70, reps: 8, completed: 0 }]);
    const draftAfterSave = await queryRows(
      page,
      `SELECT COUNT(*) AS count FROM app_meta WHERE key = 'workout.active_session_draft'`,
    );
    expect(draftAfterSave).toEqual([{ count: 0 }]);
  });

  test('runs bodyweight, timed, and cardio modalities with typed results', async ({ page }) => {
    await fillRoutineName(page, 'Modality Tour');
    await page.getByText('Add routine', { exact: true }).click();
    await page.getByText('Modality Tour', { exact: true }).first().click();

    const builder = page.getByRole('dialog').filter({ hasText: 'Routine builder' });
    for (const exerciseName of ['Push-up', 'Plank', 'Treadmill Walk']) {
      await builder.getByText('Choose from exercise library', { exact: true }).click();
      await page
        .getByRole('dialog')
        .last()
        .getByRole('button', { name: `Add ${exerciseName}` })
        .click();
      await expect(page.getByText('Exercise library', { exact: true })).not.toBeVisible();
      await expect(builder.getByText(exerciseName, { exact: true })).toBeVisible();
    }

    for (const exerciseName of ['Push-up', 'Plank', 'Treadmill Walk']) {
      await builder.getByText(exerciseName, { exact: true }).click();
      await builder.getByRole('textbox', { name: `${exerciseName} superset group` }).fill('tour');
      await builder.getByRole('textbox', { name: 'Active (seconds)' }).fill('5');
      await builder.getByRole('textbox', { name: 'Rest (seconds, 0 = no rest)' }).fill('0');
      if (exerciseName === 'Push-up') {
        await builder.getByRole('textbox', { name: 'Target reps min' }).fill('8');
        await builder.getByRole('textbox', { name: 'Target reps max' }).fill('12');
      } else {
        await builder.getByRole('textbox', { name: 'Target duration (seconds)' }).fill('5');
      }
      if (exerciseName === 'Treadmill Walk') {
        await builder.getByRole('textbox', { name: 'Target distance' }).fill('3');
        await builder.getByRole('textbox', { name: 'Target pace' }).fill('8');
      }
    }
    await builder.getByLabel('Close').click();

    await page.getByText('Modality Tour', { exact: true }).first().click();
    await page.getByRole('dialog').getByText('Start workout', { exact: true }).click();
    await expect(page.getByText(/bodyweight · 8–12 reps/)).toBeVisible();
    await page.getByRole('textbox', { name: 'Reps' }).fill('10');
    await page.getByText('Start', { exact: true }).first().click();
    // Typed bodyweight sets are manual events: the active timer is only a
    // pacing aid and stops without fabricating completion.
    await page.getByRole('button', { name: 'Complete set 1' }).click();

    await expect(page.getByText('Plank', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/timed · target/)).toBeVisible();
    await expect(page.getByText('Treadmill Walk', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(/cardio · target/)).toBeVisible();
    await page.getByRole('textbox', { name: 'Distance' }).fill('3.2');
    await page.getByRole('textbox', { name: 'Pace' }).fill('7.5');
    await expect(page.getByText('Workout complete!')).toBeVisible({ timeout: 15_000 });
    await page.getByText('Save and finish', { exact: true }).click();
    await expect(page.getByText('Workout saved')).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Done', exact: true }).click();

    await page.getByRole('button', { name: 'History and insights' }).click();
    await expect(page.getByText('Recent sessions')).toBeVisible();
    await page
      .getByLabel(/Open session from/)
      .first()
      .click();
    const detail = page.getByRole('dialog');
    await expect(detail.getByText('Push-up', { exact: true })).toBeVisible();
    await expect(detail.getByText('Plank', { exact: true }).first()).toBeVisible();
    await expect(detail.getByText('Treadmill Walk', { exact: true }).first()).toBeVisible();
    await expect(detail.getByText(/3.2 distance/)).toBeVisible();
    await expect(detail.getByText(/pace 7.5/)).toBeVisible();
  });

  test('keeps the entered duration when the work timer completes a set', async ({ page }) => {
    await runSql(
      page,
      `INSERT INTO workout_routines (id, name, created_at, updated_at)
       VALUES ('wrk_timed', 'Timed session', '2026-10-18T09:00:00.000Z', '2026-10-18T09:00:00.000Z');
       INSERT INTO routine_exercises
         (id, routine_id, name, sort_order, created_at, updated_at, catalog_exercise_id, modality)
       VALUES ('ex_timed', 'wrk_timed', 'Plank', 0, '2026-10-18T09:00:00.000Z',
               '2026-10-18T09:00:00.000Z', 'builtin_plank', 'timed');
       INSERT INTO routine_exercise_sets
         (id, exercise_id, set_number, active_seconds, rest_seconds, created_at, updated_at)
       VALUES ('eset_timed', 'ex_timed', 1, 2, 0, '2026-10-18T09:00:00.000Z',
               '2026-10-18T09:00:00.000Z');`,
    );
    await returnToApp(page);
    await goToTab(page, 'workout');
    await page.getByRole('button', { name: 'Open Timed session routine' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Start workout' }).click();
    await page.getByRole('textbox', { name: 'Duration (seconds)' }).fill('3');
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await expect(page.getByText('Workout complete!')).toBeVisible();
    await page.getByRole('button', { name: 'Save and finish' }).click();
    await expect(page.getByText('Workout saved')).toBeVisible();

    expect(
      await queryRows(page, 'SELECT completed, duration_seconds FROM workout_session_sets'),
    ).toEqual([{ completed: 1, duration_seconds: 3 }]);
  });

  test('tracks body weight and an optional goal locally', async ({ page }) => {
    // Body weight lives inside the History & insights disclosure (W9.1).
    await page.getByRole('button', { name: 'History and insights' }).click();
    await expect(page.getByText('Log weight', { exact: true })).toBeVisible();
    await page.getByText('Log weight', { exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Weight', exact: true }).fill('80');
    await dialog.getByRole('textbox', { name: 'Goal weight (optional)' }).fill('75');
    await dialog.getByText('Save weight and goal', { exact: true }).click();
    await expect(page.getByText('80 kg', { exact: true })).toBeVisible();
    await expect(page.getByText('Goal · 75 kg', { exact: true })).toBeVisible();

    await page
      .getByLabel(/Edit body weight/)
      .first()
      .click();
    const editDialog = page.getByRole('dialog');
    await editDialog.getByRole('textbox', { name: 'Weight', exact: true }).fill('81');
    await editDialog.getByText('Save changes', { exact: true }).click();
    await expect(page.getByText('81 kg', { exact: true })).toBeVisible();

    await page
      .getByLabel(/Delete body weight/)
      .first()
      .click();
    const confirmDialog = page.getByRole('dialog');
    await confirmDialog.getByText('Delete entry', { exact: true }).click();
    await expect(page.getByText('81 kg', { exact: true })).not.toBeVisible();
    await expect(page.getByText('Goal · 75 kg', { exact: true })).toBeVisible();

    await page.reload();
    await page.waitForLoadState('load');
    await goToTab(page, 'workout');
    // The disclosure is collapsed again after reload; the goal persists.
    await page.getByRole('button', { name: 'History and insights' }).click();
    await expect(page.getByText('Goal · 75 kg', { exact: true })).toBeVisible();

    // Row oracles: the entry is soft-deleted and the goal weight persisted in
    // the recoverable workout preferences.
    const entries = await queryRows(page, `SELECT weight, deleted_at FROM body_weight_entries`);
    expect(entries).toHaveLength(1);
    expect(entries[0]?.deleted_at).not.toBeNull();
    const prefs = await queryRows(
      page,
      `SELECT value FROM app_meta WHERE key = 'workout_preferences'`,
    );
    expect(prefs).toHaveLength(1);
    expect(JSON.parse(String(prefs[0]?.value))).toMatchObject({
      goalWeight: { value: 75, unit: 'kg' },
    });

    // The goal keeps its own unit: logging a measurement in lb must not
    // silently reinterpret the stored 75 kg goal as 75 lb.
    await returnToApp(page);
    await goToTab(page, 'workout');
    await page.getByRole('button', { name: 'History and insights' }).click();
    await page.getByText('Log weight', { exact: true }).click();
    const lbDialog = page.getByRole('dialog');
    await lbDialog.getByText('lb', { exact: true }).click();
    await lbDialog.getByRole('textbox', { name: 'Weight', exact: true }).fill('176');
    await lbDialog.getByText('Save weight and goal', { exact: true }).click();
    await expect(page.getByText('176 lb', { exact: true })).toBeVisible();
    await expect(page.getByText('Goal · 75 kg', { exact: true })).toBeVisible();

    // Re-typing the same number with the toggle on lb is an explicit unit
    // correction: the goal becomes 75 lb.
    await page.getByText('Log weight', { exact: true }).click();
    const fixDialog = page.getByRole('dialog');
    await fixDialog.getByText('lb', { exact: true }).click();
    await fixDialog.getByRole('textbox', { name: 'Weight', exact: true }).fill('175');
    const fixGoal = fixDialog.getByRole('textbox', { name: 'Goal weight (optional)' });
    await fixGoal.fill('');
    await fixGoal.fill('75');
    await fixDialog.getByText('Save weight and goal', { exact: true }).click();
    await expect(page.getByText('Goal · 75 lb', { exact: true })).toBeVisible();
  });
});
