import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { fillRoutineName } from './helpers/forms';

/**
 * Snapshot sequencer proof on live V2 (`useRebootData` P08 sequence guard: each
 * slice keeps its own counter, and only a newer read of that slice discards a result).
 *
 * When two `refreshAll()` sweeps overlap (e.g. a delayed older foreground
 * refresh vs a newer refresh after creating a second routine), an init-script
 * delays ONLY the older `SELECT * FROM routine_exercises` worker response by
 * 1.8s. Once the delayed stale response arrives, the workout counter rejects it so
 * the newer routine deck is never reverted to the stale snapshot.
 */

type HoldWindow = Window & {
  __shRoutineHold?: { captured: boolean; delayed: boolean };
  __armRoutineHold?: () => void;
};

async function installResponseDelayPatch(page: Page) {
  await page.addInitScript(() => {
    const proto = Worker.prototype;
    const originalPostMessage = proto.postMessage;
    const originalAddEventListener = proto.addEventListener;
    const DELAY_MS = 1800;
    let armed = false;
    let heldRequestId: number | null = null;
    let targetStatementId: number | null = null;

    const state = { captured: false, delayed: false };
    (window as HoldWindow).__shRoutineHold = state;
    (window as HoldWindow).__armRoutineHold = () => {
      armed = true;
      heldRequestId = null;
      targetStatementId = null;
      state.captured = false;
      state.delayed = false;
    };

    proto.postMessage = function (
      message: unknown,
      transferOrOptions?: Transferable[] | StructuredSerializeOptions,
    ) {
      const candidate = message as {
        id?: unknown;
        type?: unknown;
        data?: { nativeStatementId?: unknown };
      } | null;
      const type = typeof candidate?.type === 'string' ? candidate.type : '';
      if (armed && type === 'prepare') {
        let text = '';
        try {
          text = JSON.stringify(message);
        } catch {
          text = '';
        }
        const statementId = candidate?.data?.nativeStatementId;
        if (
          /SELECT \* FROM routine_exercises/i.test(text) &&
          typeof statementId === 'number' &&
          typeof candidate?.id === 'number'
        ) {
          targetStatementId = statementId;
          armed = false;
        }
      }
      if (
        heldRequestId === null &&
        targetStatementId !== null &&
        type === 'getAll' &&
        candidate?.data?.nativeStatementId === targetStatementId &&
        typeof candidate?.id === 'number'
      ) {
        heldRequestId = candidate.id;
        state.captured = true;
      }
      const options = Array.isArray(transferOrOptions)
        ? { transfer: transferOrOptions }
        : transferOrOptions;
      return originalPostMessage.call(this, message, options);
    };

    proto.addEventListener = function (
      type: string,
      listener: EventListenerOrEventListenerObject | null,
      options?: boolean | AddEventListenerOptions,
    ) {
      if (type === 'message' && typeof listener === 'function') {
        const wrapped = (event: Event) => {
          const id = (event as MessageEvent).data?.id;
          if (heldRequestId !== null && id === heldRequestId) {
            heldRequestId = null;
            state.delayed = true;
            setTimeout(() => listener(event), DELAY_MS);
            return;
          }
          listener(event);
        };
        return originalAddEventListener.call(this, type, wrapped, options);
      }
      if (listener === null) return;
      return originalAddEventListener.call(this, type, listener, options);
    };
  });
}

const WORKOUT_PANEL = '#sh-section-panel-workout';

test.describe('workout refresh snapshot ordering', () => {
  test.setTimeout(120_000);

  test('a delayed older refreshAll snapshot cannot revert a newer routine deck', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTab(page, 'workout');
    await clearDatabase(page);

    const ts = '2026-10-18T09:00:00.000Z';
    await runSql(
      page,
      `INSERT INTO workout_routines (id, name, created_at, updated_at, deleted_at)
       VALUES ('wrk_order_1', 'Ordering Day', '${ts}', '${ts}', NULL);
       INSERT INTO routine_exercises
         (id, routine_id, name, sort_order, modality, supports_external_load, created_at, updated_at, deleted_at)
       VALUES ('ex_order_1', 'wrk_order_1', 'Barbell Back Squat', 0, 'weighted_strength', 1, '${ts}', '${ts}', NULL);`,
    );

    await installResponseDelayPatch(page);
    await returnToApp(page);
    await goToTab(page, 'workout');

    const panel = page.locator(WORKOUT_PANEL);
    await expect(panel.getByText('Ordering Day', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(panel.getByText('YOUR ROUTINE DECK (1)', { exact: true })).toBeVisible();

    // Arm the one-shot response delay, then trigger an OLDER refreshAll via
    // web foreground visibilitychange. Its routine_exercises read is held 1.8s.
    await page.evaluate(() => (window as HoldWindow).__armRoutineHold?.());
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForFunction(
      () => (window as HoldWindow).__shRoutineHold?.captured === true,
      null,
      { timeout: 10_000 },
    );

    // While the older refreshAll is held, create a second routine and trigger a
    // newer refreshAll (via Settings open/close or foreground refresh) so the
    // newer sequence claims state immediately.
    await fillRoutineName(page, 'Newer Routine');
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });
    await dialog
      .getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', { exact: true })
      .fill('Barbell Bench Press');
    await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });

    // Trigger a newer refreshAll so the workout counter advances past the held read.
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

    await expect(panel.getByText('Newer Routine', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(panel.getByText('YOUR ROUTINE DECK (2)', { exact: true })).toBeVisible();

    await expect
      .poll(() => page.evaluate(() => (window as HoldWindow).__shRoutineHold?.delayed === true), {
        timeout: 6_000,
      })
      .toBe(true);

    // Let the delayed older snapshot arrive and attempt to apply.
    await page.waitForTimeout(2_400);

    // The sequence guard must reject the stale claim: both routines survive.
    await expect(panel.getByText('Ordering Day', { exact: true }).first()).toBeVisible();
    await expect(panel.getByText('Newer Routine', { exact: true }).first()).toBeVisible();
    await expect(panel.getByText('YOUR ROUTINE DECK (2)', { exact: true })).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT name FROM workout_routines WHERE deleted_at IS NULL ORDER BY name ASC`,
    );
    expect(rows).toEqual([{ name: 'Newer Routine' }, { name: 'Ordering Day' }]);
  });
});
