import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { fillRoutineName } from './helpers/forms';
import { seedSql } from './helpers/seed';
import { switchSection } from './helpers/oracles';

/**
 * Tier-2 silent-write honesty: the Workout Arena surface on live V2
 * (`EnergyArenaScreen` + `useRebootData` + `SettingsWorkoutSection`).
 *
 * Every live V2 Workout write is pinned at the REAL SQLite boundary using
 * `RAISE(ABORT)` triggers:
 *  a. a rejected write is announced via an accessible alert (`role="alert"`),
 *     and modals / active sessions stay open with user work intact;
 *  b. the durable rows and `sync_outbox` stay at their pre-tap truth (no
 *     partial routine, no phantom tombstone, no log, no reward);
 *  c. once the injected failure is cleared, retrying commits cleanly once.
 */

const WORKOUT_PANEL = '#sh-section-panel-workout';
const ROUTINE_INSERT = 'wf_routine_insert';
const EXERCISE_INSERT = 'wf_exercise_insert';
const ROUTINE_DELETE = 'wf_routine_delete';
const LOG_INSERT = 'wf_log_insert';
const PREFS_WRITE = 'wf_workout_prefs_write';
const TRANSIENT_WINDOW_MS = 18_000;

async function createRoutine(page: Page, name: string, exercises = 'Barbell Bench Press') {
  await fillRoutineName(page, name);
  const dialog = page.getByRole('dialog', { name: 'Create Routine' });
  await dialog
    .getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', { exact: true })
    .fill(exercises);
  await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 15_000 });
  await expect(page.locator(WORKOUT_PANEL).getByText(name, { exact: true }).first()).toBeVisible({
    timeout: 15_000,
  });
}

async function settleRewards(page: Page): Promise<void> {
  await switchSection(page, 'momentum');
  const passport = page.locator('#sh-section-panel-momentum');
  await expect(passport.getByText(/LEVEL \d+ • [1-9]\d* XP/)).toBeVisible({ timeout: 15_000 });
}

async function injectTransientAbort(page: Page, sql: string): Promise<() => Promise<void>> {
  const deadlineSeconds = await page.evaluate(
    (windowMs) => Math.floor(Date.now() / 1000 + windowMs / 1000),
    TRANSIENT_WINDOW_MS,
  );
  await seedSql(page, sql.replace('__DEADLINE__', String(deadlineSeconds)));
  return () =>
    page
      .waitForFunction(
        (deadline) => Math.floor(Date.now() / 1000) >= deadline + 1,
        deadlineSeconds,
        { timeout: TRANSIENT_WINDOW_MS + 30_000 },
      )
      .then(() => undefined);
}

test.describe('Workout write-failure honesty', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTab(page, 'workout');
    await clearDatabase(page);
    await goToTab(page, 'workout');
  });

  test('a rejected routine create keeps the modal and typed draft open with an alert, then creates once on retry', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await seedSql(
      page,
      `CREATE TRIGGER ${ROUTINE_INSERT}
         BEFORE INSERT ON workout_routines
         BEGIN SELECT RAISE(ABORT, 'routine-create-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'workout');

    await fillRoutineName(page, 'Blocked routine');
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });
    await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();

    // (a) Inline alert inside the modal stays visible and fits within 360px.
    const alert = dialog.getByRole('alert');
    await expect(alert).toBeVisible({ timeout: 10_000 });
    const box = await alert.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(360);

    // (b) Typed draft survives and nothing was persisted.
    await expect(dialog.getByPlaceholder('e.g. Push Day Sculpt', { exact: true })).toHaveValue(
      'Blocked routine',
    );
    expect(
      await queryRows(page, `SELECT COUNT(*) AS n FROM workout_routines WHERE deleted_at IS NULL`),
    ).toEqual([{ n: 0 }]);
    expect(
      await queryRows(
        page,
        `SELECT COUNT(*) AS n FROM sync_outbox WHERE entity = 'workout_routines'`,
      ),
    ).toEqual([{ n: 0 }]);

    // (c) Retry after clearing trigger creates exactly one routine.
    await runSql(page, `DROP TRIGGER ${ROUTINE_INSERT};`);
    await returnToApp(page);
    await goToTab(page, 'workout');
    await createRoutine(page, 'Blocked routine');

    expect(
      await queryRows(page, `SELECT COUNT(*) AS n FROM workout_routines WHERE deleted_at IS NULL`),
    ).toEqual([{ n: 1 }]);
    expect(
      await queryRows(page, `SELECT operation FROM sync_outbox WHERE entity = 'workout_routines'`),
    ).toEqual([{ operation: 'create' }]);
    await returnToApp(page);
  });

  test('a rejected exercise insert rolls back the parent routine and reports an alert, then succeeds on retry', async ({
    page,
  }) => {
    await seedSql(
      page,
      `CREATE TRIGGER ${EXERCISE_INSERT}
         BEFORE INSERT ON routine_exercises
         BEGIN SELECT RAISE(ABORT, 'exercise-insert-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'workout');

    await fillRoutineName(page, 'Rollback Routine');
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });
    await dialog
      .getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', { exact: true })
      .fill('Barbell Bench Press');
    await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();

    // (a) Error alert inside Create Routine modal; modal stays open.
    await expect(dialog.getByRole('alert')).toBeVisible({ timeout: 10_000 });
    await expect(dialog).toBeVisible();

    // (b) Rollback (P12) leaves zero active routines and zero routine exercises.
    expect(
      await queryRows(page, `SELECT COUNT(*) AS n FROM workout_routines WHERE deleted_at IS NULL`),
    ).toEqual([{ n: 0 }]);
    expect(
      await queryRows(page, `SELECT COUNT(*) AS n FROM routine_exercises WHERE deleted_at IS NULL`),
    ).toEqual([{ n: 0 }]);

    // (c) Retry after clearing trigger creates the routine + exercise cleanly.
    await runSql(page, `DROP TRIGGER ${EXERCISE_INSERT};`);
    await returnToApp(page);
    await goToTab(page, 'workout');
    await createRoutine(page, 'Rollback Routine', 'Barbell Bench Press');

    expect(
      await queryRows(page, `SELECT name FROM workout_routines WHERE deleted_at IS NULL`),
    ).toEqual([{ name: 'Rollback Routine' }]);
    expect(
      await queryRows(page, `SELECT name FROM routine_exercises WHERE deleted_at IS NULL`),
    ).toEqual([{ name: 'Barbell Bench Press' }]);
    await returnToApp(page);
  });

  test('a rejected routine delete keeps the routine live with an alert, then deletes cleanly on in-app retry', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await createRoutine(page, 'Doomed routine');
    await createRoutine(page, 'Survivor routine');

    const waitForWindowToClose = await injectTransientAbort(
      page,
      `CREATE TRIGGER ${ROUTINE_DELETE}
         BEFORE UPDATE ON workout_routines
         WHEN NEW.deleted_at IS NOT NULL
           AND CAST(strftime('%s', 'now') AS INTEGER) < __DEADLINE__
         BEGIN SELECT RAISE(ABORT, 'routine-delete-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'workout');

    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Delete Doomed routine', exact: true }).click();
    const confirm = page.getByRole('dialog', { name: 'Remove Routine' });
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: 'Remove Routine', exact: true }).click();

    // (a) Error alert toast announced; confirmation modal remains open.
    await expect(page.getByRole('alert').getByText('Could not remove routine')).toBeVisible({
      timeout: 10_000,
    });
    await expect(confirm).toBeVisible();

    // Wait out transient trigger window without reloading, then retry IN APP.
    await waitForWindowToClose();
    await confirm.getByRole('button', { name: 'Remove Routine', exact: true }).click();
    await expect(confirm).toHaveCount(0);
    await expect(
      panel.getByRole('button', { name: 'Delete Doomed routine', exact: true }),
    ).toHaveCount(0);
    await expect(
      panel.getByRole('button', { name: 'Delete Survivor routine', exact: true }),
    ).toBeVisible();

    expect(
      await queryRows(page, `SELECT name, deleted_at FROM workout_routines ORDER BY name ASC`),
    ).toEqual([
      { name: 'Doomed routine', deleted_at: expect.any(String) },
      { name: 'Survivor routine', deleted_at: null },
    ]);
    expect(
      await queryRows(
        page,
        `SELECT r.name, o.operation FROM sync_outbox o
           JOIN workout_routines r ON r.id = o.id
          WHERE o.entity = 'workout_routines'
          ORDER BY r.name ASC`,
      ),
    ).toEqual([
      { name: 'Doomed routine', operation: 'delete' },
      { name: 'Survivor routine', operation: 'create' },
    ]);
    await returnToApp(page);
  });

  test('a rejected Finish Workout preserves the live session, mints no log/reward, and commits once on retry', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await createRoutine(page, 'Finish blocked', 'Barbell Bench Press');

    const waitForWindowToClose = await injectTransientAbort(
      page,
      `CREATE TRIGGER ${LOG_INSERT}
         BEFORE INSERT ON workout_logs
         WHEN CAST(strftime('%s', 'now') AS INTEGER) < __DEADLINE__
         BEGIN SELECT RAISE(ABORT, 'workout-log-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'workout');

    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();
    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();
    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();

    // (a) Visible alert; no milestone celebration; active session + completed set preserved.
    await expect(page.getByRole('alert').getByText('Workout save failed')).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText('Finish blocked Crushed!')).toHaveCount(0);
    await expect(panel.getByText('LIVE SESSION', { exact: true })).toBeVisible();
    await expect(panel.getByText('1/3', { exact: true })).toBeVisible();

    // (c) Retry IN APP after transient failure expires: commits exactly once + 1 reward.
    await waitForWindowToClose();
    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await expect(page.getByText('Finish blocked Crushed!', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();
    await settleRewards(page);

    expect(await queryRows(page, 'SELECT COUNT(*) AS n FROM workout_logs')).toEqual([{ n: 1 }]);
    expect(
      await queryRows(
        page,
        `SELECT COUNT(*) AS n FROM gamification_events
          WHERE event_kind = 'workout'
            AND source_key = (SELECT id FROM workout_logs LIMIT 1)`,
      ),
    ).toEqual([{ n: 1 }]);
    await returnToApp(page);
  });

  test('a rejected Settings workout preference save announces an alert and persists cleanly on retry', async ({
    page,
  }) => {
    await seedSql(
      page,
      `CREATE TRIGGER ${PREFS_WRITE}
         BEFORE INSERT ON app_meta
         WHEN NEW.key = 'workout_preferences'
         BEGIN SELECT RAISE(ABORT, 'prefs-write-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'workout');

    await page.getByRole('button', { name: 'Open settings', exact: true }).click();
    const settingsPanel = page.locator('#sh-section-panel-settings');
    await expect(settingsPanel.getByText('Training preferences', { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    await settingsPanel
      .getByRole('button', { name: 'Training weight unit lb', exact: true })
      .click();
    await expect(
      settingsPanel.getByText('Unable to save the training weight unit right now.', {
        exact: true,
      }),
    ).toBeVisible({ timeout: 10_000 });

    // Stored preferences remain absent on failure.
    expect(
      await queryRows(page, `SELECT value FROM app_meta WHERE key = 'workout_preferences'`),
    ).toEqual([]);

    // Drop trigger and retry: saves cleanly.
    await runSql(page, `DROP TRIGGER ${PREFS_WRITE};`);
    await returnToApp(page);
    await goToTab(page, 'workout');
    await page.getByRole('button', { name: 'Open settings', exact: true }).click();
    await expect(settingsPanel.getByText('Training preferences', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await settingsPanel
      .getByRole('button', { name: 'Training weight unit lb', exact: true })
      .click();
    await expect(
      settingsPanel.getByText('Training weight unit set to lb. Existing logs stay unchanged.', {
        exact: true,
      }),
    ).toBeVisible({ timeout: 10_000 });

    const prefs = await queryRows(
      page,
      `SELECT value FROM app_meta WHERE key = 'workout_preferences'`,
    );
    expect(prefs).toHaveLength(1);
    expect(JSON.parse(String(prefs[0]?.value))).toMatchObject({ trainingWeightUnit: 'lb' });
    await returnToApp(page);
  });
});
