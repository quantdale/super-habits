import type { Locator } from '@playwright/test';
import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { installClock } from './helpers/clock';
import { rapidPress } from './helpers/gestures';
import { seedSql } from './helpers/seed';
import { switchSection } from './helpers/oracles';

/**
 * Focus launch intent and session ownership (OpenSpec `focus-session-intent`):
 * visiting is not starting, an explicit choice sticks, active work is never
 * replaced, and one Finish writes one row whatever happens around it.
 */

const LONG =
  'Review the accessibility checklist and collect approval from the project team before Friday';
const MIN = 60_000;

const panelOf = (page: Page) => page.locator('#sh-section-panel-pomodoro');
const button = (page: Page, name: string | RegExp) =>
  panelOf(page).getByRole('button', { name, exact: true });
const attribution = (page: Page) => button(page, /^(Choose a task|Change task, now .+)$/);

async function seedTasks(page: Page) {
  const titles = [1, 2, 3, 4, 5, 6, 7].map((n) => `Task ${n}`).concat(LONG);
  const values = titles.map(
    (title, i) =>
      `('todo_${1790000000000 + i}_abcdefg${i}', '${title}', 0, ${i + 1}, '2026-08-01T00:00:00.000Z', '2026-08-01T00:00:00.000Z')`,
  );
  await seedSql(
    page,
    `INSERT INTO todos (id, title, completed, sort_order, created_at, updated_at) VALUES ${values.join(',')};`,
  );
  await returnToApp(page);
}

async function pickTask(page: Page, title: string) {
  await attribution(page).click();
  const dialog = page.getByRole('dialog', { name: 'Choose a task' });
  await dialog.getByRole('radio', { name: title, exact: true }).click();
  await expect(dialog).toBeHidden();
}

async function finish(page: Page) {
  await button(page, 'Finish').click();
  const cta = page.getByRole('button', { name: 'Continue', exact: true }).first();
  await expect(cta).toBeVisible({ timeout: 15_000 });
  await cta.click();
}

const sessions = (page: Page) =>
  queryRows(page, 'SELECT duration_seconds, linked_todo_title FROM pomodoro_sessions');

async function reload(page: Page) {
  await returnToApp(page);
  await switchSection(page, 'pomodoro');
}

test.describe('Focus session intent', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await installClock(page, new Date('2026-08-10T09:00:00.000Z'));
    await goToTab(page, 'pomodoro');
    await clearDatabase(page);
    await seedTasks(page);
  });

  test('visiting Focus neither starts a timer nor links a task', async ({ page }) => {
    await switchSection(page, 'pomodoro');
    await expect(button(page, 'Choose a task')).toBeVisible();
    await expect(button(page, 'Start')).toBeEnabled();
    await switchSection(page, 'overview');
    await switchSection(page, 'pomodoro');
    await expect(button(page, 'Choose a task')).toBeVisible();
    expect(
      await queryRows(page, "SELECT key FROM app_meta WHERE key LIKE 'pomodoro.studio%'"),
    ).toEqual([]);
  });

  test('Today Start 25m starts one unlinked session and is not replayed', async ({ page }) => {
    // An earlier selection must not leak into a generic start.
    await switchSection(page, 'pomodoro');
    await pickTask(page, 'Task 3');
    await switchSection(page, 'overview');
    await page
      .locator('#sh-section-panel-overview')
      .getByRole('button', { name: 'Start 25m Focus', exact: true })
      .first()
      .click();
    await expect(panelOf(page).getByText('Running, 25 min session')).toBeVisible();
    await expect(button(page, 'Choose a task')).toBeVisible();

    await button(page, 'Discard session').click();
    await page
      .getByRole('dialog', { name: 'Discard this session?' })
      .getByRole('button', { name: 'Discard', exact: true })
      .click();
    await expect(button(page, 'Start')).toBeVisible();

    await page.goBack();
    await expect(page.locator('#sh-section-panel-overview')).toBeVisible();
    await page.goForward();
    await expect(button(page, 'Start')).toBeVisible();
    await reload(page);
    await expect(button(page, 'Start')).toBeEnabled();
    await expect(button(page, 'Choose a task')).toBeVisible();
    expect(await sessions(page)).toEqual([]);
  });

  test('a task launch selects that task, and any open task can replace it directly', async ({
    page,
  }) => {
    await switchSection(page, 'todos');
    const tasks = page.locator('#sh-section-panel-todos');
    await tasks.getByRole('button', { name: 'Actions for Task 1', exact: true }).first().click();
    await tasks.getByRole('button', { name: 'Focus on Task 1', exact: true }).click();
    await expect(button(page, 'Change task, now Task 1')).toBeVisible();
    await expect(button(page, 'Start')).toBeEnabled();

    // All eight open tasks are offered, not the first four.
    await attribution(page).click();
    const dialog = page.getByRole('dialog', { name: 'Choose a task' });
    await expect(dialog.getByRole('radio')).toHaveCount(9);
    await dialog.getByLabel('Search tasks').fill('accessibility');
    await expect(dialog.getByRole('radio')).toHaveCount(1);
    await dialog.getByRole('radio', { name: LONG, exact: true }).click();

    await expect(button(page, `Change task, now ${LONG}`)).toBeVisible();
    await switchSection(page, 'overview');
    await switchSection(page, 'pomodoro');
    await expect(button(page, `Change task, now ${LONG}`)).toBeVisible();
    await reload(page);
    await expect(button(page, `Change task, now ${LONG}`)).toBeVisible();
    await expect(button(page, 'Start')).toBeEnabled();
  });

  test('changing the task mid-session keeps the clock and credits only the last choice', async ({
    page,
  }) => {
    await switchSection(page, 'pomodoro');
    await pickTask(page, 'Task 1');
    await button(page, 'Start').click();
    await expect(button(page, 'Pause')).toBeVisible();
    await page.clock.fastForward(10 * MIN);

    await pickTask(page, 'Task 7');
    await expect(button(page, 'Change task, now Task 7')).toBeVisible();
    await expect(panelOf(page).getByText(/^14:5\d$/)).toBeVisible();
    await expect(button(page, 'Pause')).toBeVisible();

    await button(page, 'Pause').click();
    await expect(button(page, 'Resume')).toBeVisible();
    await pickTask(page, 'No task');
    await expect(button(page, 'Choose a task')).toBeVisible();
    await pickTask(page, 'Task 5');
    await expect(button(page, 'Change task, now Task 5')).toBeVisible();
    await expect(button(page, 'Resume')).toBeVisible();
    await expect(panelOf(page).getByText(/^14:5\d$/)).toBeVisible();

    await finish(page);
    await expect(panelOf(page).getByText('10m logged today', { exact: true })).toBeVisible();
    const rows = await sessions(page);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.linked_todo_title).toBe('Task 5');
    expect(Number(rows[0]?.duration_seconds)).toBeGreaterThanOrEqual(600);
    expect(Number(rows[0]?.duration_seconds)).toBeLessThan(660);
  });

  test('competing launches and a new default leave paused work untouched', async ({ page }) => {
    await switchSection(page, 'pomodoro');
    await pickTask(page, 'Task 2');
    await button(page, 'Start').click();
    await expect(button(page, 'Pause')).toBeVisible();
    await page.clock.fastForward(8 * MIN);
    await button(page, 'Pause').click();
    const pausedAt = panelOf(page).getByText(/^Paused, (17:00|16:\d{2}) left$/);
    await expect(pausedAt).toBeVisible();
    const frozen = (await pausedAt.textContent()) ?? '';
    const intact = async () => {
      await expect(panelOf(page).getByText(frozen, { exact: true })).toBeVisible();
      await expect(button(page, 'Change task, now Task 2')).toBeVisible();
      await expect(button(page, 'Resume')).toBeVisible();
    };
    // The baseline's +5m reset a paused session. No duration control is offered now.
    await expect(button(page, 'Increase focus duration by 5 minutes')).toHaveCount(0);

    await switchSection(page, 'overview');
    await page
      .locator('#sh-section-panel-overview')
      .getByRole('button', { name: 'Start 25m Focus', exact: true })
      .first()
      .click();
    await intact();
    await expect(panelOf(page).getByText(/Your session is still going/)).toBeVisible();

    await switchSection(page, 'todos');
    const tasks = page.locator('#sh-section-panel-todos');
    await tasks.getByRole('button', { name: 'Actions for Task 1', exact: true }).first().click();
    await tasks.getByRole('button', { name: 'Focus on Task 1', exact: true }).click();
    await intact();

    await runSql(
      page,
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('pomodoro_settings', '{"focusMinutes":40,"shortBreakMinutes":5,"longBreakMinutes":15,"sessionsBeforeLongBreak":4}')`,
    );
    await reload(page);
    await intact();
    await expect(panelOf(page).getByText(/^1[67]:\d{2}$/)).toBeVisible();
  });

  test('reload recovers running, overtime and paused time, and logs nothing by itself', async ({
    page,
  }) => {
    await switchSection(page, 'pomodoro');
    await pickTask(page, 'Task 6');
    await button(page, 'Start').click();
    await expect(button(page, 'Pause')).toBeVisible();
    await page.clock.fastForward(5 * MIN);
    await reload(page);
    await expect(panelOf(page).getByText(/^(19|20):\d{2}$/)).toBeVisible();
    await expect(button(page, 'Change task, now Task 6')).toBeVisible();

    await page.clock.fastForward(25 * MIN);
    await reload(page);
    await expect(panelOf(page).getByText('25 min done, still counting')).toBeVisible();
    await expect(panelOf(page).getByText(/^\+05:\d{2}$/)).toBeVisible();
    expect(await sessions(page)).toEqual([]);

    await reload(page);
    await button(page, 'Pause').click();
    await expect(button(page, 'Resume')).toBeVisible();
    await page.clock.fastForward(180 * MIN);
    await reload(page);
    await expect(panelOf(page).getByText(/^\+05:\d{2}$/)).toBeVisible();
    await expect(button(page, 'Resume')).toBeVisible();

    await finish(page);
    const rows = await sessions(page);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.linked_todo_title).toBe('Task 6');
    expect(Math.floor(Number(rows[0]?.duration_seconds) / 60)).toBe(30);
  });

  test('Finish logs once across a double tap, a failed write and reloads', async ({ page }) => {
    await runSql(
      page,
      `CREATE TRIGGER focus_intent_block BEFORE INSERT ON pomodoro_sessions
         BEGIN SELECT RAISE(ABORT, 'blocked'); END;`,
    );
    await reload(page);
    await button(page, 'Start').click();
    await expect(button(page, 'Pause')).toBeVisible();
    await page.clock.fastForward(12 * MIN);
    await button(page, 'Finish').click();
    await expect(page.getByRole('alert').getByText('Focus log failed')).toBeVisible();
    await expect(button(page, 'Resume')).toBeVisible();

    await runSql(page, 'DROP TRIGGER focus_intent_block;');
    // Time spent before the retry is not billed: Finish froze the session.
    await page.clock.fastForward(60 * MIN);
    await reload(page);
    await expect(panelOf(page).getByText(/^Paused, (13:00|12:\d{2}) left$/)).toBeVisible();
    await rapidPress(button(page, 'Finish'), 3);
    await expect(page.getByText('12 minutes logged', { exact: true })).toBeVisible();
    await reload(page);
    await expect(button(page, 'Start')).toBeEnabled();

    const rows = await sessions(page);
    expect(rows).toHaveLength(1);
    expect(Math.floor(Number(rows[0]?.duration_seconds) / 60)).toBe(12);
    expect(
      await queryRows(page, "SELECT operation FROM sync_outbox WHERE entity = 'pomodoro_sessions'"),
    ).toEqual([{ operation: 'create' }]);
    expect(
      await queryRows(page, "SELECT id FROM gamification_events WHERE event_kind = 'focus'"),
    ).toHaveLength(1);
    expect(
      await queryRows(page, "SELECT key FROM app_meta WHERE key LIKE 'pomodoro.studio%'"),
    ).toEqual([]);
  });

  test('the away notice gives the session total, and a glance away needs none', async ({
    page,
  }) => {
    const hide = (hidden: boolean) =>
      page.evaluate((value) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    const notice = panelOf(page).getByText(/kept counting while you were away/);
    await switchSection(page, 'pomodoro');
    await button(page, 'Start').click();
    await expect(button(page, 'Pause')).toBeVisible();
    await page.clock.fastForward(10 * MIN);

    await hide(true);
    await page.clock.fastForward(5_000);
    await hide(false);
    await expect(panelOf(page).getByText(/^14:\d{2}$/)).toBeVisible();
    await expect(notice).toHaveCount(0);

    await hide(true);
    await page.clock.fastForward(5 * MIN);
    await hide(false);
    await expect(notice).toHaveText('It kept counting while you were away. Session total: 15m.');
  });

  test('a forgotten session says so after a reload and can log just the planned length', async ({
    page,
  }) => {
    await switchSection(page, 'pomodoro');
    await pickTask(page, LONG);
    await button(page, 'Start').click();
    await expect(button(page, 'Pause')).toBeVisible();
    // Ordinary overtime keeps the plain Finish.
    await page.clock.fastForward(40 * MIN);
    await expect(button(page, 'Finish')).toBeVisible();
    await expect(button(page, 'Finish with the planned 25m')).toHaveCount(0);

    await page.clock.fastForward(890 * MIN);
    await reload(page);
    await expect(
      panelOf(page).getByText('It kept counting while you were away. Session total: 15h 30m.'),
    ).toBeVisible();
    await expect(button(page, 'Finish 15h 30m')).toBeVisible();
    expect(await sessions(page)).toEqual([]);
    await reload(page);

    await rapidPress(button(page, 'Finish with the planned 25m'), 3);
    await expect(page.getByText('25 minutes logged', { exact: true })).toBeVisible();
    await reload(page);
    await expect(button(page, 'Start')).toBeEnabled();
    expect(await sessions(page)).toEqual([{ duration_seconds: 1500, linked_todo_title: LONG }]);
    expect(
      await queryRows(page, "SELECT operation FROM sync_outbox WHERE entity = 'pomodoro_sessions'"),
    ).toEqual([{ operation: 'create' }]);
  });

  test('a failed planned finish shows a plain sentence and still offers both lengths', async ({
    page,
  }) => {
    await runSql(
      page,
      `CREATE TRIGGER focus_intent_block BEFORE INSERT ON pomodoro_sessions
         BEGIN SELECT RAISE(ABORT, 'blocked'); END;`,
    );
    await reload(page);
    await button(page, 'Start').click();
    await expect(button(page, 'Pause')).toBeVisible();
    await page.clock.fastForward(90 * MIN);
    await button(page, 'Finish with the planned 25m').click();
    await expect(
      page.getByRole('alert').getByText('That change was not saved. Try again.'),
    ).toBeVisible();
    await runSql(page, 'DROP TRIGGER focus_intent_block;');
    await reload(page);
    await expect(button(page, 'Resume')).toBeVisible();
    await expect(button(page, 'Finish with the planned 25m')).toBeVisible();
    await button(page, 'Finish 1h 30m').click();
    await expect(page.getByText('1h 30m logged', { exact: true })).toBeVisible();
    const rows = await sessions(page);
    expect(rows).toHaveLength(1);
    expect(Math.floor(Number(rows[0]?.duration_seconds) / 60)).toBe(90);
  });

  test('setting the device clock back keeps the session and its counted time', async ({ page }) => {
    await switchSection(page, 'pomodoro');
    await button(page, 'Start').click();
    await expect(button(page, 'Pause')).toBeVisible();
    await page.clock.fastForward(10 * MIN);
    await expect(panelOf(page).getByText(/^1[45]:\d{2}$/)).toBeVisible();

    const corrected = new Date('2026-08-08T09:00:00.000Z');
    await page.clock.setSystemTime(corrected);
    await page.clock.runFor(2000);
    await expect(panelOf(page).getByText(/^14:\d{2}$/)).toBeVisible();
    await reload(page);
    await expect(panelOf(page).getByText(/^14:\d{2}$/)).toBeVisible();

    await finish(page);
    const rows = await queryRows(
      page,
      'SELECT started_at, ended_at, duration_seconds FROM pomodoro_sessions',
    );
    expect(rows).toHaveLength(1);
    expect(Math.floor(Number(rows[0]?.duration_seconds) / 60)).toBe(10);
    expect(String(rows[0]?.started_at).slice(0, 10)).toBe('2026-08-08');
    expect(Date.parse(String(rows[0]?.ended_at)) - corrected.getTime()).toBeLessThan(2 * MIN);
  });

  test('an unbroken 80 character title stays whole in the task list', async ({ page }) => {
    const unbroken = 'x'.repeat(80);
    await runSql(page, `UPDATE todos SET title = '${unbroken}' WHERE title = 'Task 1'`);
    await reload(page);
    for (const [width, height] of [
      [360, 740],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await attribution(page).click();
      const dialog = page.getByRole('dialog', { name: 'Choose a task' });
      const row = dialog.getByRole('radio', { name: unbroken, exact: true });
      await expect(row).toBeVisible();
      const spill = await row.evaluate((el) => {
        const text = Array.from(el.querySelectorAll('[dir="auto"]')).find((node) =>
          node.textContent?.startsWith('xxx'),
        )!;
        const range = document.createRange();
        range.selectNodeContents(text);
        const right = Math.max(...Array.from(range.getClientRects(), (rect) => rect.right));
        return right - el.getBoundingClientRect().right;
      });
      expect(spill, `${width}px`).toBeLessThanOrEqual(0);
      await dialog.getByRole('button', { name: 'Close task list', exact: true }).click();
      await expect(dialog).toBeHidden();
    }
  });

  test('malformed recovery state is dropped without a session row', async ({ page }) => {
    await runSql(
      page,
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('pomodoro.studio_focus.v1', '{"id":"pom_1_abcdefgh","startedAtMs":')`,
    );
    await reload(page);
    await expect(button(page, 'Start')).toBeEnabled();
    expect(await sessions(page)).toEqual([]);
  });
});

test.describe('Focus geometry', () => {
  const states = ['idle', 'running', 'paused', 'overtime', 'forgotten'] as const;

  /** Entire control inside the scroll viewport, above the dock and not covered. */
  async function expectUnobstructed(control: Locator, label: string) {
    const problem = await control.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const dock = document.querySelector('[aria-label="Section tabs"]')!.getBoundingClientRect();
      let scroller = el.parentElement;
      while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) {
        scroller = scroller.parentElement;
      }
      const top = scroller ? scroller.getBoundingClientRect().top : 0;
      if (box.top < top || box.bottom > dock.top) {
        return `spans ${box.top}..${box.bottom}, viewport ${top}..${dock.top}`;
      }
      if (box.left < 0 || box.right > innerWidth) return `spans x ${box.left}..${box.right}`;
      const covered = [0.15, 0.5, 0.85].some((x) =>
        [0.15, 0.5, 0.85].some((y) => {
          const hit = document.elementFromPoint(box.left + box.width * x, box.top + box.height * y);
          return !hit || !(el.contains(hit) || hit.contains(el));
        }),
      );
      return covered ? 'covered by another element' : null;
    });
    expect(problem, label).toBeNull();
  }

  async function expectNoOverlap(controls: Locator[], label: string) {
    const boxes = await Promise.all(
      controls.map(async (control) => (await control.boundingBox())!),
    );
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) {
        const apart =
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y;
        expect(apart, label).toBe(true);
      }
    }
  }

  async function enter(page: Page, state: (typeof states)[number]) {
    if (state === 'running') {
      await button(page, 'Start').click();
      await expect(button(page, 'Pause')).toBeVisible();
    } else if (state === 'paused') {
      await page.clock.fastForward(3 * MIN);
      await button(page, 'Pause').click();
      await expect(button(page, 'Resume')).toBeVisible();
    } else if (state === 'overtime') {
      await button(page, 'Resume').click();
      await page.clock.fastForward(30 * MIN);
      await expect(panelOf(page).getByText('25 min done, still counting')).toBeVisible();
    } else if (state === 'forgotten') {
      // The tallest state: overtime, the reopened notice and both lengths.
      await page.clock.fastForward(900 * MIN);
      await reload(page);
      await expect(panelOf(page).getByText(/kept counting while you were away/)).toBeVisible();
    }
  }

  const controlsFor = (page: Page, state: (typeof states)[number]) => [
    attribution(page),
    panelOf(page).getByText(/^\+?(\d{1,2}:)?\d{2}:\d{2}$/),
    ...(state === 'idle'
      ? ['Start', 'Log 25m', 'Presets', 'Increase focus duration by 5 minutes']
      : [
          state === 'paused' ? 'Resume' : 'Pause',
          ...(state === 'forgotten' ? [/^Finish \d+h/, 'Finish with the planned 25m'] : ['Finish']),
          'Discard session',
        ]
    ).map((name) => button(page, name)),
  ];

  test('a long task, the clock and every action fit at 390 by 844 in every state', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await installClock(page, new Date('2026-08-10T09:00:00.000Z'));
    await goToTab(page, 'pomodoro');
    await clearDatabase(page);
    await seedTasks(page);
    await switchSection(page, 'pomodoro');
    await pickTask(page, LONG);
    for (const state of states) {
      await enter(page, state);
      const controls = controlsFor(page, state);
      for (const control of controls)
        await expectUnobstructed(control, `${state} ${String(control)}`);
      await expectNoOverlap(controls, state);
    }
  });

  test('every action stays reachable at 360 by 740, also with enlarged text', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await installClock(page, new Date('2026-08-10T09:00:00.000Z'));
    await goToTab(page, 'pomodoro');
    await clearDatabase(page);
    await seedTasks(page);
    await switchSection(page, 'pomodoro');
    await pickTask(page, LONG);
    for (const state of states) {
      await enter(page, state);
      for (const scale of [1, 1.5]) {
        await panelOf(page).evaluate((panel, factor) => {
          for (const el of Array.from(panel.querySelectorAll<HTMLElement>('[dir="auto"]'))) {
            const { fontSize, lineHeight } = getComputedStyle(el);
            el.dataset.base ??= `${parseFloat(fontSize)} ${parseFloat(lineHeight)}`;
            const [size, line] = el.dataset.base.split(' ').map(Number);
            // The clock caps its own scaling, as maxFontSizeMultiplier does on device.
            const by = size > 30 ? Math.min(factor, 1.15) : factor;
            el.style.fontSize = factor === 1 ? '' : `${size * by}px`;
            if (line) el.style.lineHeight = factor === 1 ? '' : `${line * by}px`;
          }
        }, scale);
        const controls = controlsFor(page, state);
        for (const control of controls) {
          await control.scrollIntoViewIfNeeded();
          await expectUnobstructed(control, `${state} x${scale} ${String(control)}`);
        }
        await expectNoOverlap(controls, `${state} x${scale}`);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        ).toBeLessThanOrEqual(0);
      }
    }
  });
});
