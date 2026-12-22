import { expect, type Page } from '@playwright/test';
import { defineJourney } from '../helpers/journey';
import { expectRows, expectRowsEventually, switchSection } from '../helpers/oracles';
import { returnToApp } from '../helpers/dbHarness';
import { clickCaloriesAddEntry, fillCaloriesMacros } from '../helpers/forms';
import { openNewTodoModal, openTodayActivity, submitTodoModal } from '../helpers/navigation';

/**
 * J1 — "A Tuesday" (task 4.1, priority P1, tagged @p0).
 *
 * Persona P1 (Maya, the Daily Driver): one continuous session across
 * Overview → Habits → Todos → Calories → Pomodoro, with a 25-minute focus
 * timer running across every section switch. The multi-surface regression
 * this journey exists for: the focus session in `RebootSessionProvider` and
 * every section's aggregates must survive switching — and re-visiting Overview
 * must immediately reflect mutations committed in other studios.
 *
 * Fixture: TYPICAL (~14 days of history) seeded through the real app database.
 * Clock: fixed at 08:00 local on Tuesday 2026-06-30 (installed before first
 * render).
 */
defineJourney({
  persona: 'P1 — Maya, the Daily Driver',
  goal: 'One Tuesday from Overview → Habits → Todos → Calories → Pomodoro, with a focus timer surviving every section switch',
  fixture: 'TYPICAL',
  clock: { startAt: '2026-06-30T08:00:00' },
  tags: ['@p0'],
  risks: ['R6', 'R8'],
  steps: [
    {
      name: 'Open on Overview: seeded aggregates match the persisted rows',
      run: async ({ page }) => {
        await switchSection(page, 'overview');
        const today = await todayKey(page);

        // Row-level ground truth (seeded TYPICAL): 8 pending todos, 8 focus
        // sessions, 600 kcal today, 4 live habits.
        await expectRows(
          page,
          'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL AND completed = 0',
          (rows) => expect(Number(rows[0]?.n)).toBe(8),
        );
        await expectRows(page, 'SELECT COUNT(*) AS n FROM pomodoro_sessions', (rows) =>
          expect(Number(rows[0]?.n)).toBe(8),
        );
        await expectRows(
          page,
          `SELECT COALESCE(SUM(calories),0) AS n FROM calorie_entries WHERE deleted_at IS NULL AND consumed_on = '${today}'`,
          (rows) => expect(Number(rows[0]?.n)).toBe(600),
        );
        await expectRows(
          page,
          'SELECT COUNT(*) AS n FROM habits WHERE deleted_at IS NULL',
          (rows) => expect(Number(rows[0]?.n)).toBe(4),
        );

        // Compute exact today focus minutes from persisted focus sessions.
        await expectRows(
          page,
          "SELECT started_at, duration_seconds FROM pomodoro_sessions WHERE session_type = 'focus'",
          (rows) => {
            let sec = 0;
            for (const row of rows) {
              const d = new Date(String(row.started_at));
              const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
              if (key === today) sec += Number(row.duration_seconds ?? 0);
            }
            setActingStore('todayFocusMinBase', Math.round(sec / 60));
          },
        );

        // Capture seeded baselines used for relative (seed-drift-proof)
        // negative oracles in the remaining steps.
        await expectRows(page, 'SELECT COUNT(*) AS n FROM habit_completions', (rows) =>
          setActingStore('completionsBase', Number(rows[0]?.n)),
        );
        await expectRows(
          page,
          `SELECT COUNT(*) AS n FROM habit_completions WHERE date_key = '${today}'`,
          (rows) => setActingStore('completionsTodayBase', Number(rows[0]?.n)),
        );
        await expectRows(page, 'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL', (rows) =>
          setActingStore('todosLiveBase', Number(rows[0]?.n)),
        );
        await expectRows(page, 'SELECT COUNT(*) AS n FROM pomodoro_sessions', (rows) =>
          setActingStore('pomodoroBase', Number(rows[0]?.n)),
        );
        await expectRows(
          page,
          `SELECT COUNT(*) AS n FROM calorie_entries WHERE deleted_at IS NULL AND consumed_on = '${today}'`,
          (rows) => setActingStore('calTodayBaseRows', Number(rows[0]?.n)),
        );
        await expectRows(
          page,
          `SELECT COALESCE(SUM(calories),0) AS n FROM calorie_entries WHERE deleted_at IS NULL AND consumed_on = '${today}'`,
          (rows) => setActingStore('calTodayBaseSum', Number(rows[0]?.n)),
        );

        // Assert the Overview surfaces reflect those rows.
        await expectOpenTasks(page, 8);
        const overviewPanel = page.locator('#sh-section-panel-overview');
        await openTodayActivity(page);
        await expect(overviewPanel.getByText('600 kcal', { exact: true }).first()).toBeVisible();
        const todayFocusMinBase = getActingStore<number>('todayFocusMinBase');
        await expect(
          overviewPanel.getByText(`${todayFocusMinBase}m`, { exact: true }).first(),
        ).toBeVisible();

        // Second, independent surface: Focus's today summary.
        await switchSection(page, 'pomodoro');
        await expect(
          page
            .locator('#sh-section-panel-pomodoro')
            .getByText(`${todayFocusMinBase}m logged today`, { exact: true }),
        ).toBeVisible();
      },
    },
    {
      name: 'Tick two habits on Habits; row oracle + negative oracle + Overview unchanged',
      run: async ({ page }) => {
        await switchSection(page, 'habits');
        const habitsPanel = page.locator('#sh-section-panel-habits');
        await expect(
          habitsPanel.getByRole('button', { name: /^Open Habit .* details\./ }),
        ).toHaveCount(4);

        // Tick two distinct habits (Habit 2: target 3; Habit 5: target 99).
        await tickHabit(page, 'Habit 2');
        await tickHabit(page, 'Habit 5');

        const today = await todayKey(page);
        await expectRows(
          page,
          `SELECT COUNT(*) AS n FROM habit_completions WHERE date_key = '${today}'`,
          (rows) =>
            expect(Number(rows[0]?.n)).toBe(getActingStore<number>('completionsTodayBase') + 2),
        );
        await expectRows(
          page,
          `SELECT h.name, c.count FROM habit_completions c JOIN habits h ON h.id = c.habit_id WHERE c.date_key = '${today}' AND h.name IN ('Habit 2', 'Habit 5') ORDER BY h.name`,
          (rows) => {
            expect(rows).toHaveLength(2);
            expect(rows.map((r) => r.name).sort()).toEqual(['Habit 2', 'Habit 5']);
            for (const r of rows) expect(Number(r.count)).toBe(1);
          },
        );
        // Negative oracle: nothing else changed.
        await expectRows(page, 'SELECT COUNT(*) AS n FROM habit_completions', (rows) =>
          expect(Number(rows[0]?.n)).toBe(getActingStore<number>('completionsBase') + 2),
        );
        await expectRows(page, 'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL', (rows) =>
          expect(Number(rows[0]?.n)).toBe(getActingStore<number>('todosLiveBase')),
        );
        await expectRows(page, 'SELECT COUNT(*) AS n FROM pomodoro_sessions', (rows) =>
          expect(Number(rows[0]?.n)).toBe(getActingStore<number>('pomodoroBase')),
        );

        // Second surface: Overview Tasks/Focus aggregates must be unchanged.
        await expectOpenTasks(page, 8);
        await openTodayActivity(page);
        await expect(
          page
            .locator('#sh-section-panel-overview')
            .getByText(`${getActingStore<number>('todayFocusMinBase')}m`, { exact: true })
            .first(),
        ).toBeVisible();
      },
    },
    {
      name: 'Add a todo on Todos; Overview pending count rises (stale-aggregate catch)',
      run: async ({ page }) => {
        await switchSection(page, 'todos');
        const todosPanel = page.locator('#sh-section-panel-todos');
        await openNewTodoModal(page);
        await todosPanel.getByPlaceholder('Add a task...', { exact: true }).fill('Buy groceries');
        await submitTodoModal(page, { waitForClose: true });
        await expect(todosPanel.getByText('Buy groceries', { exact: true }).first()).toBeVisible();

        const today = await todayKey(page);
        // Row-level: exactly one new non-deleted, incomplete todo.
        await expectRows(
          page,
          "SELECT COUNT(*) AS n FROM todos WHERE title = 'Buy groceries' AND deleted_at IS NULL AND completed = 0",
          (rows) => expect(Number(rows[0]?.n)).toBe(1),
        );
        // Negative oracle: habits/completions/pomodoro untouched.
        await expectRows(page, 'SELECT COUNT(*) AS n FROM habit_completions', (rows) =>
          expect(Number(rows[0]?.n)).toBe(getActingStore<number>('completionsBase') + 2),
        );
        await expectRows(page, 'SELECT COUNT(*) AS n FROM pomodoro_sessions', (rows) =>
          expect(Number(rows[0]?.n)).toBe(getActingStore<number>('pomodoroBase')),
        );
        // Daily-recurring "Task 7" has exactly one live occurrence for today.
        await expectRows(
          page,
          `SELECT COUNT(*) AS n FROM todos WHERE title = 'Task 7' AND deleted_at IS NULL AND due_date = '${today}'`,
          (rows) => expect(Number(rows[0]?.n)).toBe(1),
        );
        await expectRows(
          page,
          'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL AND completed = 0',
          (rows) => setActingStore('todosPendingAfterAdd', Number(rows[0]?.n)),
        );

        // Immediate UI + second surface: Overview and Tasks reflect the new pending count.
        await returnToApp(page);
        await switchSection(page, 'todos');
        await expect(
          page
            .locator('#sh-section-panel-todos')
            .getByText('Buy groceries', { exact: true })
            .first(),
        ).toBeVisible();
        await expectOpenTasks(page, getActingStore<number>('todosPendingAfterAdd'));
      },
    },
    {
      name: 'Log breakfast in Calories; Overview daily total reflects it',
      run: async ({ page }) => {
        await switchSection(page, 'calories');
        await fillCaloriesMacros(page, 'Scrambled eggs 🍳', '12', '1', '8', '0');
        const dialog = page.getByRole('dialog').filter({ hasText: 'Log a Meal' }).first();
        await dialog.getByRole('button', { name: 'Breakfast', exact: true }).click();
        await clickCaloriesAddEntry(page);

        const caloriesPanel = page.locator('#sh-section-panel-calories');
        await expect(
          caloriesPanel.getByText('Scrambled eggs 🍳', { exact: true }).first(),
        ).toBeVisible({ timeout: 15_000 });
        await expect(caloriesPanel.getByText('724 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });

        const today = await todayKey(page);
        await expectRows(
          page,
          "SELECT food_name, calories, meal_type, consumed_on FROM calorie_entries WHERE deleted_at IS NULL AND food_name = 'Scrambled eggs 🍳'",
          (rows) => {
            expect(rows).toHaveLength(1);
            expect(Number(rows[0]?.calories)).toBe(124);
            expect(rows[0]?.meal_type).toBe('breakfast');
            expect(rows[0]?.consumed_on).toBe(today);
          },
        );
        await expectRows(page, 'SELECT COUNT(*) AS n FROM saved_meals', (rows) =>
          expect(Number(rows[0]?.n)).toBe(1),
        );
        // Negative oracle: completions/pomodoro untouched.
        await expectRows(page, 'SELECT COUNT(*) AS n FROM habit_completions', (rows) =>
          expect(Number(rows[0]?.n)).toBe(getActingStore<number>('completionsBase') + 2),
        );
        await expectRows(page, 'SELECT COUNT(*) AS n FROM pomodoro_sessions', (rows) =>
          expect(Number(rows[0]?.n)).toBe(getActingStore<number>('pomodoroBase')),
        );

        // Reload + second surface: Calories and Overview agree on 724 kcal.
        await returnToApp(page);
        await switchSection(page, 'calories');
        await expect(
          page
            .locator('#sh-section-panel-calories')
            .getByText('Scrambled eggs 🍳', { exact: true })
            .first(),
        ).toBeVisible();
        await expect(
          page.locator('#sh-section-panel-calories').getByText('724 / 2,000 kcal'),
        ).toBeVisible();

        await switchSection(page, 'overview');
        await openTodayActivity(page);
        await expect(
          page
            .locator('#sh-section-panel-overview')
            .getByText(`${getActingStore<number>('calTodayBaseSum') + 124} kcal`, { exact: true })
            .first(),
        ).toBeVisible();
      },
    },
    {
      name: 'Start a 25-minute focus session on Focus; timer is running',
      run: async ({ page }) => {
        await switchSection(page, 'pomodoro');
        const focusPanel = page.locator('#sh-section-panel-pomodoro');
        await focusPanel.getByRole('button', { name: 'Start', exact: true }).click();
        await expect(focusPanel.getByRole('button', { name: 'Pause', exact: true })).toBeVisible({
          timeout: 5_000,
        });

        const startTs = await page.evaluate(() => Date.now());
        const startTxt = await readTimer(page);
        expect(startTxt).toMatch(/^(25:00|24:5\d)$/);
        setActingStore('focusStartMs', startTs);
        setActingStore('focusStartIso', new Date(startTs).toISOString());
      },
    },
    {
      name: 'Timer survives a detour through Todos; complete a todo mid-focus',
      run: async ({ page }) => {
        await switchSection(page, 'todos');
        const todosPanel = page.locator('#sh-section-panel-todos');
        const pendingTask5 = todosPanel.getByRole('checkbox', {
          name: 'Complete Task 5',
          exact: true,
        });
        await pendingTask5.click();
        await expect(pendingTask5).toHaveCount(0, { timeout: 5_000 });

        // Return to Focus: the timer in RebootSessionProvider must still be running.
        await switchSection(page, 'pomodoro');
        const focusPanel = page.locator('#sh-section-panel-pomodoro');
        await expect(focusPanel.getByRole('button', { name: 'Pause', exact: true })).toBeVisible({
          timeout: 5_000,
        });
        await page.clock.fastForward(1_000);
        await expect(focusPanel.getByText(/^24:\d{2}$/).first()).toBeVisible({ timeout: 5_000 });
        const nowSec = parseTime(await readTimer(page), false);
        expect(nowSec).toBeLessThan(1500);
        expect(nowSec).toBeGreaterThanOrEqual(24 * 60);
      },
    },
    {
      name: 'Complete the focus session via the clock; exactly one session is logged',
      run: async ({ page }) => {
        const focusPanel = page.locator('#sh-section-panel-pomodoro');
        const remainingSec = parseTime(await readTimer(page));
        await page.clock.fastForward(remainingSec * 1_000);
        await expect(
          focusPanel.getByText('25 min done, still counting', { exact: true }),
        ).toBeVisible({
          timeout: 10_000,
        });
        await focusPanel.getByRole('button', { name: 'Finish', exact: true }).click();
        // Wait for the completion milestone modal, which opens only AFTER
        // data.logFocusMinutes() commits to SQLite.
        const continueBtn = page.getByRole('button', { name: 'Continue', exact: true });
        await expect(continueBtn).toBeVisible({ timeout: 15_000 });
        await continueBtn.click();
        await expect(continueBtn).toBeHidden({ timeout: 5_000 });

        const startIso = getActingStore<string>('focusStartIso');
        await expectRowsEventually(page, 'SELECT COUNT(*) AS n FROM pomodoro_sessions', (rows) =>
          expect(Number(rows[0]?.n)).toBe(getActingStore<number>('pomodoroBase') + 1),
        );
        const startUpperIso = new Date(
          getActingStore<number>('focusStartMs') + 26 * 60 * 1000,
        ).toISOString();
        await expectRows(
          page,
          `SELECT session_type, duration_seconds FROM pomodoro_sessions WHERE created_at >= '${startIso}' AND created_at < '${startUpperIso}'`,
          (rows) => {
            expect(rows).toHaveLength(1);
            expect(rows[0]?.session_type).toBe('focus');
            const dur = Number(rows[0]?.duration_seconds);
            expect(dur).toBeGreaterThanOrEqual(1500);
            expect(dur).toBeLessThanOrEqual(1505);
          },
        );
        // Negative oracles: Task 5 completed, Buy groceries pending, completions untouched.
        await expectRows(
          page,
          "SELECT COUNT(*) AS n FROM todos WHERE title = 'Task 5' AND completed = 1 AND deleted_at IS NULL",
          (rows) => expect(Number(rows[0]?.n)).toBe(1),
        );
        await expectRows(
          page,
          "SELECT COUNT(*) AS n FROM todos WHERE title = 'Buy groceries' AND completed = 0 AND deleted_at IS NULL",
          (rows) => expect(Number(rows[0]?.n)).toBe(1),
        );
        await expectRows(page, 'SELECT COUNT(*) AS n FROM habit_completions', (rows) =>
          expect(Number(rows[0]?.n)).toBe(getActingStore<number>('completionsBase') + 2),
        );

        await expectRows(page, 'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL', (rows) =>
          setActingStore('todosLiveAfterFocus', Number(rows[0]?.n)),
        );
        await expectRows(
          page,
          'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL AND completed = 0',
          (rows) => setActingStore('todosPendingAfterFocus', Number(rows[0]?.n)),
        );

        // Second surface: Overview's Focus pulse reflects the completed 25-min session today.
        const expectedFocusMin = getActingStore<number>('todayFocusMinBase') + 25;
        await returnToApp(page);
        await switchSection(page, 'overview');
        await openTodayActivity(page);
        await expect(
          page
            .locator('#sh-section-panel-overview')
            .getByText(`${expectedFocusMin}m`, { exact: true })
            .first(),
        ).toBeVisible();
      },
    },
    {
      name: 'Reload: every aggregate survives on its section and rows persist',
      run: async ({ page }) => {
        const sessionsExpected = getActingStore<number>('pomodoroBase') + 1;
        const calTodayExpected = getActingStore<number>('calTodayBaseSum') + 124;
        const expectedFocusMin = getActingStore<number>('todayFocusMinBase') + 25;
        await expectOpenTasks(page, getActingStore<number>('todosPendingAfterFocus'));
        const overviewPanel = page.locator('#sh-section-panel-overview');
        await openTodayActivity(page);
        await expect(
          overviewPanel.getByText(`${expectedFocusMin}m`, { exact: true }).first(),
        ).toBeVisible();
        await expect(
          overviewPanel.getByText(`${calTodayExpected} kcal`, { exact: true }).first(),
        ).toBeVisible();

        // Second surfaces after reload.
        await switchSection(page, 'pomodoro');
        await expect(
          page
            .locator('#sh-section-panel-pomodoro')
            .getByText(`${expectedFocusMin}m logged today`, { exact: true }),
        ).toBeVisible();
        await switchSection(page, 'habits');
        await expect(
          page
            .locator('#sh-section-panel-habits')
            .getByRole('button', { name: /^Open Habit .* details\./ }),
        ).toHaveCount(4);
        await switchSection(page, 'todos');
        await expect(
          page
            .locator('#sh-section-panel-todos')
            .getByText('Buy groceries', { exact: true })
            .first(),
        ).toBeVisible();

        // Final row-level state.
        const today = await todayKey(page);
        await expectRows(
          page,
          'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL',
          (rows) => {
            expect(Number(rows[0]?.n)).toBe(getActingStore<number>('todosLiveAfterFocus'));
          },
        );
        await expectRows(
          page,
          "SELECT COUNT(*) AS n FROM todos WHERE title = 'Task 5' AND completed = 1 AND deleted_at IS NULL",
          (rows) => expect(Number(rows[0]?.n)).toBe(1),
        );
        await expectRows(
          page,
          'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NOT NULL',
          (rows) => expect(Number(rows[0]?.n)).toBe(1),
        );
        await expectRows(
          page,
          `SELECT COUNT(*) AS n FROM habit_completions WHERE date_key = '${today}'`,
          (rows) =>
            expect(Number(rows[0]?.n)).toBe(getActingStore<number>('completionsTodayBase') + 2),
        );
        await expectRows(
          page,
          `SELECT COUNT(*) AS n FROM calorie_entries WHERE deleted_at IS NULL AND consumed_on = '${today}'`,
          (rows) => expect(Number(rows[0]?.n)).toBe(getActingStore<number>('calTodayBaseRows') + 1),
        );
        await expectRows(page, 'SELECT COUNT(*) AS n FROM pomodoro_sessions', (rows) =>
          expect(Number(rows[0]?.n)).toBe(sessionsExpected),
        );
        await expectRows(page, 'SELECT COUNT(*) AS n FROM saved_meals', (rows) =>
          expect(Number(rows[0]?.n)).toBe(1),
        );
      },
    },
  ],
});

// ---------------------------------------------------------------------------
// Helpers (spec-local)
// ---------------------------------------------------------------------------

async function todayKey(page: Page): Promise<string> {
  return page.evaluate(() => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  });
}

/**
 * Reload, then compare both task surfaces with the rows: every open task on the
 * Tasks filter, and the undated, overdue and due-today ones on Today's card.
 * Ends on Today.
 */
async function expectOpenTasks(page: Page, open: number): Promise<void> {
  const today = await todayKey(page);
  let dueNow = 0;
  await expectRows(
    page,
    `SELECT COUNT(*) AS n, SUM(due_date IS NULL OR due_date <= '${today}') AS due FROM todos WHERE deleted_at IS NULL AND completed = 0`,
    (rows) => {
      expect(Number(rows[0]?.n)).toBe(open);
      dueNow = Number(rows[0]?.due);
    },
  );
  expect(dueNow).toBeGreaterThan(0);
  await returnToApp(page);
  await switchSection(page, 'todos');
  await expect(
    page
      .locator('#sh-section-panel-todos')
      .getByRole('button', { name: `Open (${open})`, exact: true }),
  ).toBeVisible({ timeout: 15_000 });
  await switchSection(page, 'overview');
  await expect(
    page
      .locator('#sh-section-panel-overview')
      .getByRole('button', { name: new RegExp(`^(?:All|\\d+ more) tasks?, .*, ${dueNow} open$`) }),
  ).toBeVisible({ timeout: 15_000 });
}

async function dismissMilestoneIfOpen(page: Page): Promise<void> {
  const cta = page
    .getByRole('button', {
      name: /^(?:Celebrate|Celebrate & Continue|Admire Conservatory|Lock In Gains|Continue|Keep the streak going)$/,
    })
    .first();
  if ((await cta.count()) > 0 && (await cta.isVisible().catch(() => false))) {
    await cta.click();
    await cta.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => {});
  }
}

/** Add one to a quantitative habit on V2 HabitGardenScreen and await its committed count. */
async function tickHabit(page: Page, name: string): Promise<void> {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const panel = page.locator('#sh-section-panel-habits');
  const detailsBtn = panel
    .getByRole('button', { name: new RegExp(`^Open ${escapedName} details\\.`) })
    .first();
  await expect(detailsBtn).toBeVisible({ timeout: 15_000 });
  const before = Number((await detailsBtn.getAttribute('aria-label'))?.match(/(\d+) of/)?.[1] ?? 0);
  const checkInBtn = detailsBtn
    .locator('..')
    .getByRole('button', { name: /^(?:Check In Today|Check in \+1 \(\d+\/\d+\)|Completed)$/ })
    .first();
  await checkInBtn.click();
  await expect
    .poll(
      async () =>
        Number((await detailsBtn.getAttribute('aria-label'))?.match(/(\d+) of/)?.[1] ?? 0),
      { timeout: 10_000 },
    )
    .toBe(before + 1);
  await dismissMilestoneIfOpen(page);
}

/** Read the Focus clock's `mm:ss` display. */
async function readTimer(page: Page): Promise<string> {
  const el = page
    .locator('#sh-section-panel-pomodoro')
    .getByText(/^\d{2}:\d{2}$/)
    .first();
  await el.waitFor();
  return (await el.textContent())?.trim() ?? '';
}

/** Parse `mm:ss` to total seconds. */
function parseTime(txt: string, strict = true): number {
  const m = /^(\d{2}):(\d{2})$/.exec(txt);
  if (!m) {
    if (strict) throw new Error(`expected mm:ss, got "${txt}"`);
    return -1;
  }
  return Number(m[1]) * 60 + Number(m[2]);
}

const actingStore = new Map<string, unknown>();
function setActingStore(key: string, value: unknown): void {
  actingStore.set(key, value);
}
function getActingStore<T>(key: string): T {
  return actingStore.get(key) as T;
}
