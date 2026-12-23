import { expect, type Page } from '@playwright/test';
import { defineJourney } from '../helpers/journey';
import { seedFixture } from '../helpers/seed';
import { ensureDbContext, queryRows, returnToApp } from '../helpers/dbHarness';
import { openTodayActivity } from '../helpers/navigation';
import { advanceToNextDay, installClock } from '../helpers/clock';

/**
 * J8 — "Three months in" (task 4.8, priority P2; perf baselines from task 6.2).
 *
 * Persona P2 (Tom, the Weekend Returner): a device with ~90 days of history
 * across every feature. The journey walks the whole app at HEAVY volume and
 * asserts BOTH correctness and user-perceptible responsiveness:
 *
 *   - cold start: Overview interactive AND populated at HEAVY ≤ 5s (D14)
 *   - section switch across all six studios ≤ 800ms (D14)
 *   - Global Pantry search filter-input response ≤ 500ms (D14)
 *   - aggregate arithmetic at scale (row-level SQL == rendered UI)
 *   - 21-day habit consistency matrix + cross-surface habit agreement
 *   - Nutrition Table diary totals + Pantry search
 *   - large-list scroll (200 seeded todos) and Open/Completed filter
 *   - daily recurrence series integrity (exactly 1 active today-instance per series)
 *   - real day rollover: crossing midnight spawns exactly 1 next-day instance per series
 */

defineJourney({
  persona: 'P2 — Tom, the Weekend Returner',
  goal: 'HEAVY device (90 days): cold start, aggregates, habit history, diary, 200+ todo list, and the D14 responsiveness ceilings',
  tags: ['@p2'],
  risks: ['R6', 'R9'],
  steps: [
    {
      name: 'Seed HEAVY and verify volumes',
      run: async ({ page }) => {
        await seedFixture(page, 'HEAVY');
        const anchor = await todayKey(page);
        anchorKey = anchor;

        // Volumes (design HEAVY: 200 todos, 12 habits / 11 active, 275 completions,
        // 600 calorie entries, 120 pomodoro, 5 routines, 40 workout logs, 15 saved meals).
        await expectRowsNum(page, 'SELECT COUNT(*) AS n FROM todos', (n) => n === 200);
        await expectRowsNum(page, 'SELECT COUNT(*) AS n FROM habits', (n) => n === 12);
        await expectRowsNum(
          page,
          'SELECT COUNT(*) AS n FROM habits WHERE deleted_at IS NULL',
          (n) => n === 11,
        );
        await expectRowsNum(page, 'SELECT COUNT(*) AS n FROM habit_completions', (n) => n === 275);
        await expectRowsNum(page, 'SELECT COUNT(*) AS n FROM calorie_entries', (n) => n === 600);
        await expectRowsNum(page, 'SELECT COUNT(*) AS n FROM pomodoro_sessions', (n) => n === 120);
        await expectRowsNum(page, 'SELECT COUNT(*) AS n FROM workout_routines', (n) => n === 5);
        await expectRowsNum(page, 'SELECT COUNT(*) AS n FROM workout_logs', (n) => n === 40);
        await expectRowsNum(page, 'SELECT COUNT(*) AS n FROM saved_meals', (n) => n === 15);

        store(
          'todosPendingAtStart',
          await num(
            page,
            'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL AND completed = 0',
          ),
        );
        store(
          'todosCompletedAtStart',
          await num(
            page,
            'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL AND completed = 1',
          ),
        );
        store('todosTotalAtStart', 200);
        store(
          'dailyRecurrenceSeriesAtStart',
          await num(
            page,
            'SELECT COUNT(*) AS n FROM todo_recurrence_series WHERE deleted_at IS NULL',
          ),
        );
        store(
          'completionsTodayAtStart',
          await num(
            page,
            `SELECT COUNT(*) AS n FROM habit_completions WHERE date_key = '${anchor}'`,
          ),
        );
      },
    },
    {
      name: 'COLD START ≤ 5s: Overview interactive and populated at HEAVY, aggregates match the rows',
      run: async ({ page }) => {
        const anchor = anchorKey;
        const dueNow = await num(
          page,
          `SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL AND completed = 0 AND (due_date IS NULL OR due_date <= '${anchor}')`,
        );
        const calToday = await num(
          page,
          `SELECT COALESCE(SUM(calories),0) AS n FROM calorie_entries WHERE deleted_at IS NULL AND consumed_on = '${anchor}'`,
        );
        const focusRows = await queryRows(
          page,
          "SELECT started_at AS ts, duration_seconds AS sec FROM pomodoro_sessions WHERE session_type = 'focus'",
        );
        let todayFocusSec = 0;
        for (const r of focusRows) {
          const d = new Date(String(r.ts));
          const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
          if (key === anchor) todayFocusSec += Number(r.sec ?? 0);
        }
        const todayFocusMin = Math.round(todayFocusSec / 60);
        store('calToday', calToday);
        store('todayFocusMin', todayFocusMin);

        // Cold start: fresh navigation, timer starts before the request.
        const t0 = Date.now();
        await page.goto('/', { waitUntil: 'domcontentloaded' });
        const overviewPanel = page.locator('#sh-section-panel-overview');
        // Populated: both checklist cards carry the counts of the stored rows.
        await expect(
          overviewPanel.getByRole('button', {
            name: new RegExp(`^\\d+ more tasks, .*, ${dueNow} open$`),
          }),
        ).toBeVisible({ timeout: 25_000 });
        await expect(overviewPanel.getByText(/^\d+\/11$/).first()).toBeVisible();
        const coldStartMs = Date.now() - t0;
        coldStartObservedMs = coldStartMs;
        expect(
          coldStartMs,
          `cold Overview at HEAVY ${coldStartMs}ms > D14 ceiling 5000ms`,
        ).toBeLessThanOrEqual(5000);
        assertHeadroom('cold Overview', coldStartMs, 5000);
        expect(dueNow).toBeGreaterThan(0);

        // Overview aggregates match SQL ground truth.
        await openTodayActivity(page);
        await expect(
          overviewPanel.getByText(`${todayFocusMin}m`, { exact: true }).first(),
        ).toBeVisible();
        await expect(
          overviewPanel.getByText(`${calToday} kcal`, { exact: true }).first(),
        ).toBeVisible();

        const habitsPulse = overviewPanel.getByText(/^\d+\/11$/).first();
        await expect(habitsPulse).toBeVisible();
        store('overviewHabitsPulse', ((await habitsPulse.textContent()) ?? '').trim());
      },
    },
    {
      name: 'Warm up all six studios; section-switch latency ≤ 800ms (max of 6 measured switches)',
      run: async ({ page }) => {
        const tabs: SectionName[] = [
          'overview',
          'todos',
          'habits',
          'pomodoro',
          'workout',
          'calories',
        ];
        for (const tab of tabs) {
          await goToSection(page, tab);
          await expectSectionActive(page, tab);
        }
        await waitForPanelSettled(page, 'calories');

        const round: { tab: SectionName; label: string }[] = [
          { tab: 'todos', label: 'calories→todos' },
          { tab: 'habits', label: 'todos→habits' },
          { tab: 'pomodoro', label: 'habits→focus' },
          { tab: 'workout', label: 'focus→workout' },
          { tab: 'calories', label: 'workout→calories' },
          { tab: 'overview', label: 'calories→overview' },
        ];
        const measured: { label: string; ms: number }[] = [];
        for (const s of round) {
          const ms = await measureSwitch(page, s.tab);
          measured.push({ label: s.label, ms });
          expect(ms, `section switch ${s.label} ${ms}ms > D14 ceiling 800ms`).toBeLessThanOrEqual(
            800,
          );
        }
        sectionSwitchObserved = measured;
        const worst = measured.reduce((m, s) => Math.max(m, s.ms), 0);
        assertHeadroom('section switch (max of 6)', worst, 800);

        await ensureDbContext(page);
        const pendingNow = await num(
          page,
          'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL AND completed = 0',
        );
        const totalNow = await num(page, 'SELECT COUNT(*) AS n FROM todos');
        store('todosPendingAfterActivation', pendingNow);
        store('todosTotalAfterActivation', totalNow);
        await returnToApp(page);
      },
    },
    {
      name: 'Todos: 200 rows rendered, list scrolls to the end, Open/Completed filter',
      run: async ({ page }) => {
        await goToSection(page, 'todos');
        await expectSectionActive(page, 'todos');
        const panel = page.locator('#sh-section-panel-todos');
        const pending = Number(storeOf('todosPendingAtStart'));
        const completed = Number(storeOf('todosCompletedAtStart'));
        await expect(
          panel.getByRole('button', { name: `Open (${pending})`, exact: true }),
        ).toBeVisible();
        await expect(
          panel.getByRole('button', { name: `Completed (${completed})`, exact: true }),
        ).toBeVisible();

        // Large-list scroll: reveal the deepest open seeded task ('Task 200').
        await expect(panel.getByText('Task 4', { exact: true }).first()).toBeVisible();
        const lastSeedPending = panel.getByText('Task 200', { exact: true }).first();
        await lastSeedPending.scrollIntoViewIfNeeded();
        await expect(lastSeedPending).toBeVisible({ timeout: 10_000 });
        await expect(lastSeedPending).toBeInViewport();

        // Filter: Completed → seeded completed rows ('Task 6', 'Task 8') appear;
        // absent under Open (negative oracle).
        await expect(panel.getByText('Task 6', { exact: true })).toHaveCount(0);
        const completedChip = panel.getByRole('button', {
          name: `Completed (${completed})`,
          exact: true,
        });
        await completedChip.scrollIntoViewIfNeeded();
        await completedChip.click();
        await expect(completedChip).toHaveAttribute('aria-pressed', 'true');
        await expect(panel.getByRole('checkbox', { name: /^Complete / })).toHaveCount(0);
        await expect(panel.getByText('Task 6', { exact: true }).first()).toBeVisible();
        await expect(panel.getByText('Task 8', { exact: true }).first()).toBeVisible();

        // Toggle back to Open: completed rows leave the DOM.
        const openChip = panel.getByRole('button', { name: `Open (${pending})`, exact: true });
        await openChip.click();
        await expect(panel.getByRole('checkbox', { name: /^Reopen / })).toHaveCount(0);
        await expect(panel.getByText('Task 6', { exact: true })).toHaveCount(0);
      },
    },
    {
      name: 'Habits: 21-day consistency history renders for all active habits and agrees with Overview',
      run: async ({ page }) => {
        const activeHabits = await numInContext(
          page,
          'SELECT COUNT(*) AS n FROM habits WHERE deleted_at IS NULL',
        );
        await returnToApp(page);
        await goToSection(page, 'habits');
        await expectSectionActive(page, 'habits');
        const panel = page.locator('#sh-section-panel-habits');

        // Cross-surface agreement with Overview's Habits pulse (`done/11`).
        const overviewPulse = storeOf<string>('overviewHabitsPulse');
        const counts = /^(\d+)\/(\d+)$/.exec(overviewPulse);
        expect(counts, `overview habits pulse: "${overviewPulse}"`).not.toBeNull();
        expect(Number(counts![2])).toBe(activeHabits);
        await expect(
          panel.getByRole('button', { name: `All (${activeHabits})`, exact: true }),
        ).toBeVisible();
        await expect(
          panel.getByRole('button', { name: `Done (${counts![1]})`, exact: true }),
        ).toBeVisible();

        // Toggle 21-day history strip on all 11 active habit cards.
        await panel.getByRole('button', { name: 'Show 21-day history', exact: true }).click();
        await expect(panel.getByText('LAST 21 DAYS', { exact: true })).toHaveCount(activeHabits, {
          timeout: 10_000,
        });

        // Open a habit detail inspector and verify its 21-day matrix + KPIs.
        await panel
          .getByRole('button', { name: /^Open Habit \d+.* details\./ })
          .first()
          .click();
        const detailDialog = page.getByRole('dialog').first();
        await expect(detailDialog.getByText('21-DAY', { exact: true })).toBeVisible();
        await expect(detailDialog.getByText(/\d+% consistency/)).toBeVisible();
        await detailDialog
          .getByRole('button', { name: 'Close habit details', exact: true })
          .click();
      },
    },
    {
      name: 'Calories diary: meal groups match SQL totals; Global Pantry search responds ≤ 500ms',
      run: async ({ page }) => {
        const anchor = anchorKey;
        const mealRows = await queryRows(
          page,
          `SELECT meal_type AS meal, COUNT(*) AS items, COALESCE(SUM(calories),0) AS total FROM calorie_entries WHERE deleted_at IS NULL AND consumed_on = '${anchor}' GROUP BY meal_type`,
        );
        const meal = new Map(
          mealRows.map((r) => [String(r.meal), { items: Number(r.items), total: Number(r.total) }]),
        );
        expect(meal.size, 'today should have logged meals').toBeGreaterThan(0);
        await returnToApp(page);

        await goToSection(page, 'calories');
        await expectSectionActive(page, 'calories');
        const panel = page.locator('#sh-section-panel-calories');
        await expect(
          panel.getByRole('heading', { name: 'Today’s meals', exact: true }),
        ).toBeVisible();

        const MEAL_LABELS: Record<string, string> = {
          breakfast: 'Breakfast',
          lunch: 'Lunch',
          dinner: 'Dinner',
          snack: 'Snack',
        };
        for (const [ml, { total }] of meal) {
          const label = MEAL_LABELS[ml] ?? ml;
          await expect(panel.getByText(label, { exact: true }).first()).toBeVisible();
          await expect(
            panel.getByText(`${total.toLocaleString('en-US')} kcal`, { exact: true }).first(),
          ).toBeVisible();
        }
        // The seeded 0-kcal entry is today's unique breakfast row.
        await expect(panel.getByText('Oatmeal 🥣', { exact: true }).first()).toBeVisible();

        // Filter-input response (D14 ≤ 500ms): Global Pantry (90) search input.
        await panel.getByRole('button', { name: 'Browse the food pantry', exact: true }).click();
        const logDialog = page.getByRole('dialog', { name: 'Log food' });
        const pantrySearch = logDialog.getByLabel('Search pantry');
        await expect(pantrySearch).toBeVisible({ timeout: 10_000 });
        const t0 = Date.now();
        await pantrySearch.fill('ramen');
        await expect(logDialog.getByText(/Ramen/i).first()).toBeVisible({ timeout: 5_000 });
        const pantrySearchMs = Date.now() - t0;
        pantryInputObservedMs = pantrySearchMs;
        expect(
          pantrySearchMs,
          `Global Pantry search response ${pantrySearchMs}ms > D14 ceiling 500ms`,
        ).toBeLessThanOrEqual(500);
        assertHeadroom('pantry search', pantrySearchMs, 500);
      },
    },
    {
      name: 'Row-level oracles: daily recurrence series intact and the walk changed no seeded tables',
      run: async ({ page }) => {
        const anchor = anchorKey;
        const seedTotal = Number(storeOf('todosTotalAtStart')); // 200

        // Todos: read the full post-walk picture and require exactly one active
        // today-instance for every canonical daily recurrence series (no duplicate
        // expansion and no dropped series).
        const total7 = await num(page, 'SELECT COUNT(*) AS n FROM todos');
        const pending7 = await num(
          page,
          'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL AND completed = 0',
        );
        const completed7 = await num(
          page,
          'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL AND completed = 1',
        );
        const instances7 = total7 - seedTotal;
        expect(instances7, `expected 0 spurious todo rows during walk, got ${instances7}`).toBe(0);
        await expectRowsNum(
          page,
          `SELECT COUNT(*) AS n FROM (
             SELECT recurrence_id
             FROM todos
             WHERE recurrence = 'daily' AND recurrence_id IS NOT NULL
             GROUP BY recurrence_id
             HAVING SUM(CASE WHEN deleted_at IS NULL AND due_date = '${anchor}' THEN 1 ELSE 0 END) = 1
           )`,
          (n) => n === Number(storeOf('dailyRecurrenceSeriesAtStart')),
        );
        // Seeded rows were never hard-deleted: exactly the 16 seeded tombstones remain.
        await expectRowsNum(
          page,
          'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NOT NULL',
          (n) => n === 16,
        );
        expect(pending7 + completed7).toBe(
          await num(page, 'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL'),
        );

        // Sync outbox: the read-only walk enqueued zero spurious writes.
        const outbox = await outboxRecords(page);
        expect(outbox).toEqual([]);

        // Negative oracles: every seeded table is byte-identical in row count.
        await expectRowsNum(page, 'SELECT COUNT(*) AS n FROM habit_completions', (n) => n === 275);
        await expectRowsNum(
          page,
          `SELECT COUNT(*) AS n FROM habit_completions WHERE date_key = '${anchor}'`,
          (n) => n === Number(storeOf('completionsTodayAtStart')),
        );
        await expectRowsNum(page, 'SELECT COUNT(*) AS n FROM calorie_entries', (n) => n === 600);
        await expectRowsNum(page, 'SELECT COUNT(*) AS n FROM pomodoro_sessions', (n) => n === 120);
        await expectRowsNum(page, 'SELECT COUNT(*) AS n FROM workout_logs', (n) => n === 40);
        await expectRowsNum(page, 'SELECT COUNT(*) AS n FROM saved_meals', (n) => n === 15);

        commitObservedBaselines();
      },
    },
    {
      name: 'Day rollover: advancing past midnight spawns exactly one next-day instance per daily series, each enqueued once',
      run: async ({ page }) => {
        // The seed aligns every daily series onto today, so the walk above
        // proves boot never duplicates. This step proves the real rollover:
        // install the browser clock at the current wall time, boot the app
        // under it, then cross local midnight while the app is mounted.
        const anchor = anchorKey;
        const seriesCount = Number(storeOf('dailyRecurrenceSeriesAtStart'));
        expect(seriesCount, 'HEAVY must carry daily recurrence series').toBeGreaterThan(0);
        const totalBefore = await num(page, 'SELECT COUNT(*) AS n FROM todos');
        expect(totalBefore).toBe(Number(storeOf('todosTotalAtStart')));
        const pendingBefore = await num(
          page,
          'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL AND completed = 0',
        );

        await installClock(page, new Date());
        await returnToApp(page);
        await goToSection(page, 'todos');
        await expectSectionActive(page, 'todos');
        const openCount = (n: number) =>
          page
            .locator('#sh-section-panel-todos')
            .getByRole('button', { name: `Open (${n})`, exact: true });
        await expect(openCount(pendingBefore)).toBeVisible({ timeout: 15_000 });

        await advanceToNextDay(page);
        // UI evidence that the mounted app crossed the day boundary: the
        // open count grows by exactly one instance per daily series.
        await expect(openCount(pendingBefore + seriesCount)).toBeVisible({ timeout: 15_000 });

        await ensureDbContext(page);
        const nextKey = await todayKey(page);
        expect(nextKey > anchor, `page clock ${nextKey} should be after ${anchor}`).toBe(true);

        // Exactly one active next-day instance per canonical daily series.
        await expectRowsNum(
          page,
          `SELECT COUNT(*) AS n FROM (
             SELECT recurrence_id
             FROM todos
             WHERE recurrence = 'daily' AND recurrence_id IS NOT NULL
             GROUP BY recurrence_id
             HAVING SUM(CASE WHEN deleted_at IS NULL AND due_date = '${nextKey}' THEN 1 ELSE 0 END) = 1
           )`,
          (n) => n === seriesCount,
        );
        await expectRowsNum(
          page,
          `SELECT COUNT(*) AS n FROM todos WHERE recurrence = 'daily' AND due_date = '${nextKey}'`,
          (n) => n === seriesCount,
        );
        const totalAfter = await num(page, 'SELECT COUNT(*) AS n FROM todos');
        expect(totalAfter - totalBefore, 'rollover rows').toBe(seriesCount);

        // Each spawned instance enqueued exactly once; nothing else written.
        const outbox = await outboxRecords(page);
        expect(outbox.length).toBe(seriesCount);
        expect(outbox.every((r) => r.entity === 'todos' && r.operation === 'create')).toBe(true);
        expect(new Set(outbox.map((r) => r.id)).size).toBe(seriesCount);

        // Prior occurrences and tombstones are untouched by the rollover.
        await expectRowsNum(
          page,
          'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NOT NULL',
          (n) => n === 16,
        );
        await expectRowsNum(
          page,
          `SELECT COUNT(*) AS n FROM todos WHERE recurrence = 'daily' AND due_date = '${anchor}' AND deleted_at IS NULL`,
          (n) => n === seriesCount,
        );
        await returnToApp(page);
      },
    },
  ],
});

// ---------------------------------------------------------------------------
// Types & V2 section metadata
// ---------------------------------------------------------------------------

type SectionName = 'overview' | 'todos' | 'habits' | 'pomodoro' | 'workout' | 'calories';

const TAB_LABELS_NAMES: Record<SectionName, string> = {
  overview: 'Today',
  todos: 'Tasks',
  habits: 'Habits',
  pomodoro: 'Focus',
  workout: 'Workout',
  calories: 'Nutrition',
};

const SECTION_HEADINGS: Record<SectionName, string | RegExp> = {
  overview: /Good (morning|afternoon|evening)/i,
  todos: 'Tasks',
  habits: 'Habits',
  pomodoro: 'Focus',
  workout: 'Workout Arena',
  calories: 'Nutrition',
};

// ---------------------------------------------------------------------------
// Per-journey state + measured-baseline record
// ---------------------------------------------------------------------------

let anchorKey = '';
let coldStartObservedMs = -1;
let pantryInputObservedMs = -1;
let sectionSwitchObserved: { label: string; ms: number }[] = [];

const storeMap = new Map<string, unknown>();
function store(key: string, value: unknown): void {
  storeMap.set(key, value);
}
function storeOf<T>(key: string): T {
  return storeMap.get(key) as T;
}

const HEADROOM_FLOOR_PCT = 15;

function assertHeadroom(label: string, measuredMs: number, ceilingMs: number): void {
  const headroomPct = ((ceilingMs - measuredMs) / ceilingMs) * 100;
  expect(
    headroomPct,
    `${label}: ${measuredMs}ms of ${ceilingMs}ms ceiling = ${headroomPct.toFixed(1)}% headroom (< ${HEADROOM_FLOOR_PCT}% floor)`,
  ).toBeGreaterThanOrEqual(HEADROOM_FLOOR_PCT);
}

function commitObservedBaselines(): void {
  const max = sectionSwitchObserved.reduce((m, s) => Math.max(m, s.ms), 0);
  const headroom = (measured: number, ceiling: number) =>
    `${measured}/${ceiling}ms (${(((ceiling - measured) / ceiling) * 100).toFixed(1)}% headroom)`;
  // eslint-disable-next-line no-console
  console.log(
    `[J8 baseline] coldOverview=${headroom(coldStartObservedMs, 5000)} | ` +
      `maxSwitch=${headroom(max, 800)}: ${sectionSwitchObserved.map((s) => `${s.label}=${s.ms}`).join(', ')} | ` +
      `pantrySearch=${headroom(pantryInputObservedMs, 500)}`,
  );
}

// ---------------------------------------------------------------------------
// Locale helpers
// ---------------------------------------------------------------------------

async function todayKey(page: Page): Promise<string> {
  return page.evaluate(() => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  });
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

// ---------------------------------------------------------------------------
// Row oracles / measurement helpers
// ---------------------------------------------------------------------------

async function num(page: Page, sql: string): Promise<number> {
  await ensureDbContext(page);
  const rows = await queryRows(page, sql);
  return Number(rows[0]?.n ?? 0);
}

async function numInContext(page: Page, sql: string): Promise<number> {
  const rows = await queryRows(page, sql);
  return Number(rows[0]?.n ?? 0);
}

async function expectRowsNum(
  page: Page,
  sql: string,
  check: (n: number) => boolean,
): Promise<void> {
  const n = await num(page, sql);
  expect(check(n), `rows for SQL:\n${sql}\n→ n = ${n}`).toBe(true);
}

async function outboxRecords(
  page: Page,
): Promise<{ entity: string; id: string; updatedAt: string; operation: string }[]> {
  await ensureDbContext(page);
  return (await queryRows(
    page,
    `SELECT entity, id, updated_at AS updatedAt, operation
     FROM sync_outbox
     ORDER BY revision ASC`,
  )) as { entity: string; id: string; updatedAt: string; operation: string }[];
}

async function goToSection(page: Page, tab: SectionName): Promise<void> {
  await page
    .getByRole('tablist', { name: 'Section tabs' })
    .getByRole('tab', { name: TAB_LABELS_NAMES[tab], exact: true })
    .click();
}

async function expectSectionActive(page: Page, tab: SectionName): Promise<void> {
  const panel = page.locator(`#sh-section-panel-${tab}`);
  await expect(panel).toBeVisible({ timeout: 10_000 });
  const heading = SECTION_HEADINGS[tab];
  const locator =
    typeof heading === 'string'
      ? panel.getByText(heading, { exact: true }).first()
      : panel.getByText(heading).first();
  await expect(locator).toBeVisible({ timeout: 10_000 });
}

async function waitForPanelSettled(page: Page, tab: SectionName): Promise<void> {
  await page.waitForFunction(
    (panelId) => {
      const el = document.getElementById(panelId);
      if (!el) return false;
      const style = getComputedStyle(el);
      return style.display !== 'none' && Number(style.opacity) >= 0.99;
    },
    `sh-section-panel-${tab}`,
    { timeout: 10_000, polling: 'raf' },
  );
}

async function measureSwitch(page: Page, tab: SectionName): Promise<number> {
  const t0 = await page.evaluate(() => performance.now());
  await goToSection(page, tab);
  await page.waitForFunction(
    (panelId) => {
      const el = document.getElementById(panelId);
      if (!el) return false;
      const style = getComputedStyle(el);
      return style.display !== 'none' && Number(style.opacity) > 0.5 && el.childElementCount > 0;
    },
    `sh-section-panel-${tab}`,
    { timeout: 5_000, polling: 'raf' },
  );
  const elapsed = await page.evaluate((startedAt) => performance.now() - startedAt, t0);
  await waitForPanelSettled(page, tab);
  return Math.round(elapsed);
}
