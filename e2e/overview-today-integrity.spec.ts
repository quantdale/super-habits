import { test, expect } from './fixtures';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { goToTab } from './helpers/navigation';
import { advanceToNextDay, installClock, pageLocalNow } from './helpers/clock';

/**
 * Today / Overview data-integrity pins.
 *
 * The dashboard is a derived read model over the feature tables, so two
 * classes of defect must never pass here:
 *
 *  1. the glance strip ("Today at a glance") disagreeing with the rows stored
 *     for the local today date-key;
 *  2. a first-run surface (the "Nothing tracked yet" panel, the getting-started
 *     onboarding card, the "Add your first task" CTA) rendering while the device
 *     already holds tracked work — the same screen then also claims the To-Do
 *     card is "All clear".
 *
 * Both tests pin the browser clock before the app's first render so "local
 * today" is a fixed Manila day (playwright.config.ts pins Asia/Manila), never
 * a real-time midnight edge.
 */
const EVENING = new Date(Date.UTC(2026, 7, 3, 13, 30, 0)); // 2026-08-03 21:30 Manila
const NEXT_MORNING = new Date(Date.UTC(2026, 7, 4, 1, 0, 0)); // 2026-08-04 09:00 Manila

test.describe('Today glance integrity', () => {
  test('the glance strip agrees with the stored rows for the local today key', async ({ page }) => {
    await installClock(page, EVENING);
    await goToTab(page, 'overview');
    await clearDatabase(page);
    await goToTab(page, 'overview');

    expect(await pageLocalNow(page)).toContain('2026-08-03T21:');
    const todayKey = '2026-08-03';
    const yesterday = '2026-08-02';
    await runSql(
      page,
      `INSERT INTO todos (id,title,notes,completed,completed_at,due_date,priority,sort_order,created_at,updated_at)
         VALUES ('todo_today_done','Finished today',NULL,1,'2026-08-03T11:00:00.000Z','${todayKey}','normal',1,'${yesterday}T00:00:00.000Z','2026-08-03T11:00:00.000Z');
       INSERT INTO todos (id,title,notes,completed,completed_at,due_date,priority,sort_order,created_at,updated_at)
         VALUES ('todo_today_open','Due today',NULL,0,NULL,'${todayKey}','normal',2,'${yesterday}T00:00:00.000Z','2026-08-03T11:00:00.000Z');
       INSERT INTO todos (id,title,notes,completed,completed_at,due_date,priority,sort_order,created_at,updated_at)
         VALUES ('todo_overdue_open','Overdue',NULL,0,NULL,'${yesterday}','normal',3,'${yesterday}T00:00:00.000Z','2026-08-03T11:00:00.000Z');
       INSERT INTO habits (id,name,target_per_day,reminder_time,category,icon,color,created_at,updated_at)
         VALUES ('habit_a','Drink water',1,NULL,'anytime','local-drink','#3B82F6','${yesterday}T00:00:00.000Z','${yesterday}T00:00:00.000Z');
       INSERT INTO habits (id,name,target_per_day,reminder_time,category,icon,color,created_at,updated_at)
         VALUES ('habit_b','Read',1,NULL,'anytime','menu-book','#10B981','${yesterday}T00:00:00.000Z','${yesterday}T00:00:00.000Z');
       INSERT INTO habit_completions (id,habit_id,date_key,count,created_at,updated_at)
         VALUES ('hcmp_a','habit_a','${todayKey}',1,'2026-08-03T09:00:00.000Z','2026-08-03T09:00:00.000Z');
       INSERT INTO pomodoro_sessions (id,started_at,ended_at,duration_seconds,session_type,created_at)
         VALUES ('pom_today','2026-08-03T13:00:00.000Z','2026-08-03T13:30:00.000Z',1800,'focus','2026-08-03T13:30:00.000Z');
       INSERT INTO calorie_entries (id,food_name,calories,protein,carbs,fats,fiber,meal_type,consumed_on,created_at,updated_at)
         VALUES ('cal_today','Oatmeal',500,20,60,10,5,'breakfast','${todayKey}','2026-08-03T00:30:00.000Z','2026-08-03T00:30:00.000Z');`,
    );
    await returnToApp(page);
    await goToTab(page, 'overview');

    const overview = page.locator('#sh-section-panel-overview');

    // The checklists and the activity details agree with the seeded today rows:
    // Tasks: 1 completed today, 1 due today pending, 1 overdue pending -> 1/3 (2 open).
    // Habits: 1 of 2 done -> 1/2 (1 left today).
    // Focus: 30m today. Nutrition: 500 / 2000 kcal. Workout: 0 this week.
    await expect(overview.getByText('1/3', { exact: true }).first()).toBeVisible({
      timeout: 20_000,
    });
    await expect(overview.getByText('1/2', { exact: true }).first()).toBeVisible();
    await expect(overview.getByText('2 open', { exact: true })).toBeVisible();
    await expect(overview.getByText('1 left today', { exact: true })).toBeVisible();
    await expect(overview.getByText('2 of 5 done', { exact: true })).toBeVisible();
    await overview
      .getByRole('button', { name: 'Toggle daily energy and 7-day rhythm', exact: true })
      .click();
    await expect(overview.getByText(/^Focus\s*30m\s*today$/)).toBeVisible();
    await expect(overview.getByText(/^Nutrition\s*500 kcal\s*of 2000$/)).toBeVisible();
    await expect(overview.getByText(/^Workouts\s*0\s*last 7 days$/)).toBeVisible();

    // Row oracle: the strip must have been computed from these rows, not from a
    // previous day's snapshot.
    const rows = await queryRows(
      page,
      `SELECT
         (SELECT COUNT(*) FROM todos WHERE deleted_at IS NULL AND completed = 1) AS done,
         (SELECT COUNT(*) FROM todos WHERE deleted_at IS NULL AND completed = 0) AS pending,
         (SELECT COUNT(*) FROM habit_completions WHERE date_key = '${todayKey}') AS habit_done,
         (SELECT COUNT(*) FROM pomodoro_sessions WHERE session_type = 'focus') AS focus,
         (SELECT SUM(calories) FROM calorie_entries WHERE consumed_on = '${todayKey}') AS kcal`,
    );
    expect(rows).toEqual([{ done: 1, pending: 2, habit_done: 1, focus: 1, kcal: 500 }]);
  });

  test('tracked work from an earlier day keeps first-run surfaces away', async ({ page }) => {
    await installClock(page, NEXT_MORNING);
    await goToTab(page, 'overview');
    await clearDatabase(page);
    await goToTab(page, 'overview');

    expect(await pageLocalNow(page)).toContain('2026-08-04T09:');
    // The device tracked real work yesterday (a completed task) and has nothing
    // scheduled today. That is a returning user with history — not a first run.
    await runSql(
      page,
      `INSERT INTO todos (id,title,notes,completed,completed_at,due_date,priority,sort_order,created_at,updated_at)
         VALUES ('todo_done_yesterday','Ship the report',NULL,1,'2026-08-03T10:00:00.000Z','2026-08-03','normal',1,'2026-08-02T00:00:00.000Z','2026-08-03T10:00:00.000Z');`,
    );
    await returnToApp(page);
    await goToTab(page, 'overview');

    // Prior-day history suppresses first-run Demo Day CTA even when nothing is scheduled today.
    const overview = page.locator('#sh-section-panel-overview');
    await expect(overview.getByText('Clear slate', { exact: true })).toBeVisible({
      timeout: 20_000,
    });
    await expect(overview.getByRole('button', { name: /Start 25m Focus/i })).toBeVisible();
    await expect(overview.getByRole('button', { name: /Try a Demo Day/i })).toHaveCount(0);
    await expect(page.getByText('Nothing tracked yet')).toHaveCount(0);
    await expect(page.getByText('Getting started')).toHaveCount(0);

    const rows = await queryRows(
      page,
      `SELECT id, completed, completed_at FROM todos WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([
      { id: 'todo_done_yesterday', completed: 1, completed_at: '2026-08-03T10:00:00.000Z' },
    ]);
  });
});

test.describe('Today across local midnight', () => {
  test('derived cards and the glance strip follow the rollover while mounted', async ({ page }) => {
    // 2026-08-03 (a Monday) 23:55 Manila: the only open todo is due today and
    // nothing is completed yet.
    await installClock(page, new Date(Date.UTC(2026, 7, 3, 15, 55, 0)));
    await goToTab(page, 'overview');
    await clearDatabase(page);
    await goToTab(page, 'overview');
    await runSql(
      page,
      `INSERT INTO todos (id,title,notes,completed,completed_at,due_date,priority,sort_order,created_at,updated_at)
         VALUES ('todo_rollover','Pay the bill',NULL,0,NULL,'2026-08-03','normal',1,'2026-08-02T00:00:00.000Z','2026-08-03T15:50:00.000Z');`,
    );
    await returnToApp(page);
    await goToTab(page, 'overview');

    const overview = page.locator('#sh-section-panel-overview');
    // Today (Monday, Aug 3): one open obligation, nothing completed today.
    await expect(overview.getByText(/^MONDAY, AUG 3$/i)).toBeVisible({ timeout: 20_000 });
    await expect(overview.getByText('0/1', { exact: true }).first()).toBeVisible();
    await expect(overview.getByText('1 open', { exact: true })).toBeVisible();
    await expect(overview.getByText('Pay the bill', { exact: true })).toBeVisible();

    // Cross local midnight with the app mounted; no row changes.
    await advanceToNextDay(page);
    // The date header re-derives from the local clock after rollover.
    await expect(overview.getByText(/^TUESDAY, AUG 4$/i)).toBeVisible({ timeout: 20_000 });
    // The overdue task remains surfaced in Today's actionable list with 0/1 done.
    await expect(overview.getByText('Pay the bill', { exact: true })).toBeVisible();
    await expect(overview.getByText('1 open', { exact: true })).toBeVisible();
    await expect(overview.getByText('0/1', { exact: true }).first()).toBeVisible();

    const rows = await queryRows(page, `SELECT id, due_date FROM todos WHERE deleted_at IS NULL`);
    expect(rows).toEqual([{ id: 'todo_rollover', due_date: '2026-08-03' }]);
  });
});
