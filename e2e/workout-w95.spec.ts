import { test, expect, type Page } from './fixtures';
import { goToTab, sectionTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows } from './helpers/dbHarness';
import { fillRoutineName } from './helpers/forms';
import { switchSection } from './helpers/oracles';

/**
 * W9.5 Workout convergence regressions on live V2 (`EnergyArenaScreen` +
 * `RebootAppShell` + `RebootSessionProvider`):
 *
 * 1. A session kept alive across studio tab switches still commits exactly one
 *    `workout_logs` row and one `workout` gamification event keyed to `log.id`.
 * 2. A rapid double click on `Finish Workout` stays idempotent (1 log, 1 reward).
 * 3. The Workout Arena landing has exactly one page-level scroll container
 *    across `[360, 390, 412, 768, 1280]` widths and keeps its desktop content-
 *    width cap (`maxWidth: 1180`).
 * 4. Keyboard focus inside `Create Routine` stays usable (`Tab` cycles fields,
 *    typing reaches focused input, `Save Routine` stays reachable in viewport).
 */

const WORKOUT_PANEL = '#sh-section-panel-workout';

async function createAndLaunch(page: Page, name: string) {
  await fillRoutineName(page, name);
  const dialog = page.getByRole('dialog', { name: 'Create Routine' });
  await dialog
    .getByPlaceholder('Barbell Squat, Dumbbell Bench, Pull-Ups', { exact: true })
    .fill('Barbell Bench Press');
  await dialog.getByRole('button', { name: 'Save Routine', exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 15_000 });
  await page
    .locator(WORKOUT_PANEL)
    .getByRole('button', { name: 'Launch Live Session', exact: true })
    .first()
    .click();
  await expect(page.locator(WORKOUT_PANEL).getByText('LIVE SESSION', { exact: true })).toBeVisible({
    timeout: 15_000,
  });
}

async function settleWorkoutReward(page: Page) {
  await switchSection(page, 'momentum');
  const passport = page.locator('#sh-section-panel-momentum');
  await expect(passport.getByText(/LEVEL \d+ • [1-9]\d* XP/)).toBeVisible({ timeout: 15_000 });
}

test.describe('W9.5 Workout convergence', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'workout');
    await clearDatabase(page);
    await goToTab(page, 'workout');
  });

  test('a session resumed across studio tab switches saves once with one reward attribution', async ({
    page,
  }) => {
    await createAndLaunch(page, 'Resume Save Day');
    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();

    await switchSection(page, 'habits');
    await sectionTab(page, 'Workout').click();
    await expect(panel.getByText('1/3', { exact: true })).toBeVisible({ timeout: 15_000 });

    await panel.getByRole('button', { name: 'Finish Workout', exact: true }).click();
    await expect(page.getByText('Resume Save Day Crushed!', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();
    await settleWorkoutReward(page);

    const logs = await queryRows(page, 'SELECT id FROM workout_logs');
    expect(logs).toHaveLength(1);
    const logId = String(logs[0]?.id);
    const rewards = await queryRows(
      page,
      "SELECT source_key FROM gamification_events WHERE event_kind = 'workout'",
    );
    expect(rewards).toEqual([{ source_key: logId }]);
  });

  test('a rapid double Finish Workout stays idempotent', async ({ page }) => {
    await createAndLaunch(page, 'Double Finish Day');
    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Complete set 1', exact: true }).click();

    const finishBtn = panel.getByRole('button', { name: 'Finish Workout', exact: true });
    await Promise.all([
      finishBtn.click({ noWaitAfter: true, force: true }).catch(() => {}),
      finishBtn.click({ noWaitAfter: true, force: true }).catch(() => {}),
    ]);

    await expect(page.getByText('Double Finish Day Crushed!', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('button', { name: 'Lock In Gains', exact: true }).click();
    await settleWorkoutReward(page);

    const logs = await queryRows(page, 'SELECT COUNT(*) AS n FROM workout_logs');
    expect(Number(logs[0]?.n)).toBe(1);
    const rewards = await queryRows(
      page,
      "SELECT COUNT(*) AS n FROM gamification_events WHERE event_kind = 'workout'",
    );
    expect(Number(rewards[0]?.n)).toBe(1);
  });

  /** Page-level scroll containers owning the Workout studio viewport. */
  async function pageScrollContainers(page: Page) {
    return page.evaluate(() => {
      const panel = document.querySelector<HTMLElement>('#sh-section-panel-workout');
      if (!panel) return [];
      const found: { overflowY: string; scrollable: boolean }[] = [];
      let cur: HTMLElement | null = panel;
      while (cur && cur !== document.documentElement) {
        const style = getComputedStyle(cur);
        if (
          (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
          cur.clientHeight >= 200 &&
          cur.scrollHeight > cur.clientHeight
        ) {
          found.push({ overflowY: style.overflowY, scrollable: true });
        }
        cur = cur.parentElement;
      }
      return found;
    });
  }

  for (const width of [360, 390, 412, 768, 1280]) {
    test(`the landing has one page-level scroll container at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 680 });
      // Install starter routines so the page reliably overflows vertically.
      const panel = page.locator(WORKOUT_PANEL);
      await panel.getByRole('button', { name: 'Install Starter Routines', exact: true }).click();
      await expect(panel.getByText('YOUR ROUTINE DECK (3)', { exact: true })).toBeVisible({
        timeout: 15_000,
      });

      const scrollers = await pageScrollContainers(page);
      expect(scrollers).toHaveLength(1);

      const moved = await page.evaluate(() => {
        const panelEl = document.querySelector<HTMLElement>('#sh-section-panel-workout');
        let cur: HTMLElement | null = panelEl;
        while (cur && cur !== document.documentElement) {
          const style = getComputedStyle(cur);
          if (
            (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
            cur.clientHeight >= 200 &&
            cur.scrollHeight > cur.clientHeight
          ) {
            const before = cur.scrollTop;
            cur.scrollTop = cur.scrollHeight;
            const after = cur.scrollTop;
            cur.scrollTop = before;
            return after > before;
          }
          cur = cur.parentElement;
        }
        return false;
      });
      expect(moved).toBe(true);
    });
  }

  test('the desktop landing keeps its content-width cap', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const panel = page.locator(WORKOUT_PANEL);
    await expect(panel.getByText('Workout Arena', { exact: true })).toBeVisible();

    const capped = await page.evaluate(() => {
      const panelEl = document.querySelector<HTMLElement>('#sh-section-panel-workout');
      let cur: HTMLElement | null = panelEl;
      while (cur && cur !== document.documentElement) {
        const max = parseFloat(getComputedStyle(cur).maxWidth);
        if (Number.isFinite(max) && max >= 900 && max <= 1280) {
          return {
            width: cur.getBoundingClientRect().width,
            maxWidth: max,
          };
        }
        cur = cur.parentElement;
      }
      return null;
    });
    expect(capped?.maxWidth).toBe(1180);
    expect(capped!.width).toBeLessThanOrEqual(1180);
  });

  test('keyboard focus in the Create Routine modal traverses fields and keeps Save Routine reachable', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'New Routine', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Create Routine' });
    await expect(dialog).toBeVisible();

    const nameField = dialog.getByPlaceholder('e.g. Push Day Sculpt', { exact: true });
    await nameField.focus();
    await expect(nameField).toBeFocused();
    await nameField.pressSequentially('Keyboard Day 7', { delay: 30 });
    await expect(nameField).toHaveValue('Keyboard Day 7');

    // Tab advances focus cleanly to the Description input inside the modal trap.
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => {
      const el = document.activeElement as HTMLInputElement | null;
      return {
        tag: el?.tagName ?? '',
        placeholder: el?.placeholder ?? '',
      };
    });
    expect(focused.tag).toBe('INPUT');
    expect(focused.placeholder).toBe('Chest, shoulders, triceps power');

    const saveRoutine = dialog.getByRole('button', { name: 'Save Routine', exact: true });
    await expect(saveRoutine).toBeVisible();
    await expect(saveRoutine).toBeEnabled();
    const reachable = await saveRoutine.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= window.innerHeight + 1;
    });
    expect(reachable).toBe(true);
  });
});
