import { expect, type Page } from '@playwright/test';
import { defineJourney } from '../helpers/journey';
import { expectRows, switchSection } from '../helpers/oracles';
import { ensureAppContext, returnToApp, runSql } from '../helpers/dbHarness';

/**
 * "Habit lifecycle writes are user-visible" (P2, Priya the Power User)
 *
 * Lifecycle mutations from V2 `HabitGardenScreen`'s detail inspector (such as
 * soft-deleting a habit via "Remove" -> "Remove Habit") run on top of SQLite
 * `UPDATE habits ...` writes. An earlier bug silently swallowed failures and
 * closed modals unconditionally — making a failed write look like a success.
 *
 * This journey pins the repaired contract on V2 `HabitGardenScreen`:
 *  - a successful lifecycle write closes both the confirmation and detail
 *    modals and persists (`deleted_at IS NOT NULL` row oracle);
 *  - a FAILED write keeps the confirmation modal open and surfaces a visible
 *    error alert (`role="alert"`, "Could not remove habit") while leaving the
 *    persisted row intact — forced with the established `BEFORE UPDATE ON habits`
 *    `RAISE(ABORT)` SQLite trigger pattern;
 *  - after the injected failure is removed, retrying the write persists cleanly
 *    and closes the modal.
 */

const HABIT_WHERE = "name LIKE 'Habit 1%'";
const FAIL_TRIGGER = 'habit_lifecycle_write_fail';

async function dismissStartupRestorePromptIfPresent(page: Page) {
  const dismissButton = page.getByText('Not now', { exact: true });
  if (await dismissButton.isVisible().catch(() => false)) {
    await dismissButton.click();
  }
}

async function installLifecycleFailTrigger(page: Page) {
  await runSql(
    page,
    `CREATE TRIGGER ${FAIL_TRIGGER} BEFORE UPDATE ON habits
     WHEN new.name LIKE 'Habit 1%'
     BEGIN SELECT RAISE(ABORT, 'intentional lifecycle failure'); END;`,
  );
}

async function dropLifecycleFailTrigger(page: Page) {
  await runSql(page, `DROP TRIGGER IF EXISTS ${FAIL_TRIGGER};`);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Open V2 HabitGardenScreen's detail inspector -> Remove confirmation modal. */
async function openHabitRemoveConfirm(page: Page, habitName: string) {
  await switchSection(page, 'habits');
  const panel = page.locator('#sh-section-panel-habits');
  await panel
    .getByRole('button', { name: new RegExp(`^Open ${escapeRegExp(habitName)} details\\.`) })
    .first()
    .click();
  const detailDialog = page.getByRole('dialog').filter({ hasText: habitName }).first();
  await expect(detailDialog.getByRole('button', { name: 'Remove', exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await detailDialog.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove Habit', exact: true })).toBeVisible({
    timeout: 15_000,
  });
}

defineJourney({
  persona: 'P2 — Priya, the Power User',
  goal: 'habit lifecycle writes are user-visible and persist or fail loudly',
  fixture: 'SMALL',
  risks: ['R6'],
  steps: [
    {
      name: 'reset and seed SMALL; the seeded habit is active',
      run: async ({ page }) => {
        await ensureAppContext(page);
        await expectRows(
          page,
          `SELECT COUNT(*) AS n, MIN(status) AS status FROM habits WHERE ${HABIT_WHERE} AND deleted_at IS NULL`,
          (rows) => {
            expect(Number(rows[0]?.n ?? 0)).toBe(1);
            expect(rows[0]?.status).toBe('active');
          },
        );
        await returnToApp(page);
        await dismissStartupRestorePromptIfPresent(page);
        await switchSection(page, 'habits');
        await expect(
          page
            .locator('#sh-section-panel-habits')
            .getByRole('button', { name: /^Open Habit 1 — ☕ details\./ })
            .first(),
        ).toBeVisible();
      },
    },
    {
      name: 'a successful lifecycle write (remove a newly created habit) closes modals and persists deleted_at',
      run: async ({ page }) => {
        const panel = page.locator('#sh-section-panel-habits');
        await panel.getByRole('button', { name: 'Add habit', exact: true }).first().click();
        await page.getByLabel('Habit name').fill('Temp lifecycle habit');
        await page.getByLabel('Daily target value').fill('1');
        await page.getByRole('button', { name: 'Create Habit', exact: true }).click();
        await expect(panel.getByText('Temp lifecycle habit', { exact: true }).first()).toBeVisible({
          timeout: 15_000,
        });

        await openHabitRemoveConfirm(page, 'Temp lifecycle habit');
        await page.getByRole('button', { name: 'Remove Habit', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Remove Habit', exact: true })).toBeHidden({
          timeout: 15_000,
        });
        await expect(panel.getByText('Temp lifecycle habit', { exact: true })).toHaveCount(0);

        await expectRows(
          page,
          "SELECT COUNT(*) AS n, COUNT(deleted_at) AS deletedCount FROM habits WHERE name = 'Temp lifecycle habit'",
          (rows) => {
            expect(Number(rows[0]?.n ?? 0)).toBe(1);
            expect(Number(rows[0]?.deletedCount ?? 0)).toBe(1);
          },
        );
        await returnToApp(page);
      },
    },
    {
      name: 'injected write failure keeps the confirmation modal open with a visible alert and preserves the row',
      run: async ({ page }) => {
        await ensureAppContext(page);
        await installLifecycleFailTrigger(page);
        await returnToApp(page);
        await dismissStartupRestorePromptIfPresent(page);

        await openHabitRemoveConfirm(page, 'Habit 1 — ☕');
        await page.getByRole('button', { name: 'Remove Habit', exact: true }).click();
        // Loud failure: alert toast surfaces AND the confirm modal stays open.
        await expect(page.getByRole('alert').getByText('Could not remove habit')).toBeVisible({
          timeout: 15_000,
        });
        await expect(page.getByRole('button', { name: 'Remove Habit', exact: true })).toBeVisible();
        // Let the in-worker failed transaction fully unwind before DB handoff.
        await page.waitForTimeout(1500);

        await expectRows(
          page,
          `SELECT COUNT(*) AS n FROM habits WHERE ${HABIT_WHERE} AND deleted_at IS NULL`,
          (rows) => {
            expect(Number(rows[0]?.n ?? 0)).toBe(1);
          },
        );
      },
    },
    {
      name: 'once the injected failure is removed, retrying the lifecycle write closes the modal and persists',
      run: async ({ page }) => {
        await dropLifecycleFailTrigger(page);
        await returnToApp(page);
        await page.waitForTimeout(1500);
        await dismissStartupRestorePromptIfPresent(page);

        await openHabitRemoveConfirm(page, 'Habit 1 — ☕');
        await page.getByRole('button', { name: 'Remove Habit', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Remove Habit', exact: true })).toBeHidden({
          timeout: 15_000,
        });
        await expect(
          page.locator('#sh-section-panel-habits').getByText('Habit 1 — ☕', { exact: true }),
        ).toHaveCount(0);

        await expectRows(
          page,
          `SELECT COUNT(*) AS n, COUNT(deleted_at) AS deletedCount FROM habits WHERE ${HABIT_WHERE}`,
          (rows) => {
            expect(Number(rows[0]?.n ?? 0)).toBe(1);
            expect(Number(rows[0]?.deletedCount ?? 0)).toBe(1);
          },
        );
        await returnToApp(page);
      },
    },
  ],
});
