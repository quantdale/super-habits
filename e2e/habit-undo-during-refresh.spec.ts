import { expect, test, type Page } from './fixtures';
import { sectionTab, TAB_LABELS } from './helpers/navigation';
import { queryRows } from './helpers/dbHarness';
import { seedFixture } from './helpers/seed';

/**
 * A second tap (undo) on a habit check-in must not be blocked or dropped while
 * the screen is still re-reading full completion history after the first one.
 *
 * The refresh is made slow on purpose by holding the worker request that
 * prepares `getAllHabitCompletions()` (`FROM habit_completions AS completions`).
 */

type HoldWindow = Window & {
  __armHistoryHold?: () => void;
  __historyHeld?: boolean;
};

async function installHistoryHold(page: Page) {
  await page.addInitScript(() => {
    const proto = Worker.prototype;
    const originalPostMessage = proto.postMessage;
    const HOLD_MS = 2500;
    let armed = false;
    const win = window as HoldWindow;
    win.__historyHeld = false;
    win.__armHistoryHold = () => {
      armed = true;
      win.__historyHeld = false;
    };
    proto.postMessage = function (
      message: unknown,
      transferOrOptions?: Transferable[] | StructuredSerializeOptions,
    ) {
      const options = Array.isArray(transferOrOptions)
        ? { transfer: transferOrOptions }
        : transferOrOptions;
      if (armed) {
        let text = '';
        try {
          text = JSON.stringify(message);
        } catch {
          text = '';
        }
        if (/FROM habit_completions AS completions/i.test(text)) {
          armed = false;
          win.__historyHeld = true;
          setTimeout(() => originalPostMessage.call(this, message, options), HOLD_MS);
          return;
        }
      }
      return originalPostMessage.call(this, message, options);
    };
  });
}

async function todayHabit4Count(page: Page): Promise<number> {
  const todayKey = await page.evaluate(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`;
  });
  const rows = await queryRows(
    page,
    `SELECT SUM(c.count) AS total FROM habit_completions c
     INNER JOIN habits h ON h.id = c.habit_id
     WHERE c.date_key = '${todayKey}' AND h.name LIKE 'Habit 4%'`,
  );
  return Number(rows[0]?.total ?? 0);
}

test('tapping a just-checked habit again undoes it while history is still refreshing', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await installHistoryHold(page);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await seedFixture(page, 'TYPICAL');
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(sectionTab(page, TAB_LABELS.overview)).toBeVisible({ timeout: 40_000 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dbReady))
    .toBe('true');
  await sectionTab(page, TAB_LABELS.habits).click();

  const panel = page.locator('#sh-section-panel-habits');
  const card = () =>
    panel
      .getByRole('button', { name: /^Open Habit 4 — ☕ details\./ })
      .first()
      .locator('..');
  const checkInBtn = () => card().getByRole('button', { name: 'Check In Today', exact: true });
  const completedBtn = () => card().getByRole('button', { name: 'Completed', exact: true });
  const undoBtn = () => card().getByRole('button', { name: 'Undo check-in', exact: true });

  await expect(checkInBtn()).toBeVisible({ timeout: 20_000 });

  await page.evaluate(() => (window as HoldWindow).__armHistoryHold?.());
  await checkInBtn().click();
  // The committed check-in should appear immediately while the full history
  // read (`getAllHabitCompletions`) is still held for 2.5s.
  await expect(completedBtn(), 'the committed check-in shows at once').toBeVisible({
    timeout: 1_500,
  });
  expect(
    await page.evaluate(() => (window as HoldWindow).__historyHeld === true),
    'the history refresh is still in flight',
  ).toBe(true);

  await undoBtn().click({ force: true });
  await expect(checkInBtn(), 'undo reverts the check-in while history refreshes').toBeVisible({
    timeout: 10_000,
  });

  // Once every refresh has landed the row still reads unchecked, and SQLite
  // agrees (the DB harness navigates away, so it is read last).
  await page.waitForTimeout(3000);
  await expect(checkInBtn()).toBeVisible();
  expect(await todayHabit4Count(page)).toBe(0);
});
