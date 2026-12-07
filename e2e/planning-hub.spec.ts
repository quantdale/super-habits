import { test, expect, type Page } from './fixtures';
import { clearDatabase } from './helpers/db';
import { goToTab, planningHubTab } from './helpers/navigation';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { browserLocalTodayKey } from './helpers/browserDate';

/**
 * Wave 7 (Functional Completion V1): the Planning Hub (Today / Projects /
 * Goals / Progress / Timeline) previously had zero dedicated E2E coverage —
 * every view's SQL ran only against mocked databases. These journeys drive
 * the normal product entry (Overview "Plan") and certify each surface with
 * row-level SQLite oracles plus durable outbox intents, not visibility-only
 * checks. Note the established harness contract: queryRows navigates to the
 * DB document, so all UI steps finish before oracles.
 */

// Date keys are browser-evaluated (post-W17 correction H08): the app's
// `toDateKey()` reads the browser's pinned Asia/Manila clock, so a Node-side
// `new Date()` would compare/seed the host's calendar day and break across a
// UTC/Manila boundary. Use `browserLocalTodayKey(page)` at every use site.

async function openPlanHub(page: Page) {
  await page.getByRole('button', { name: 'Plan today' }).click();
  await expect(planningHubTab(page, 'Projects')).toBeVisible({ timeout: 20_000 });
}

test.describe('Planning Hub', () => {
  test.beforeEach(async ({ page }) => {
    page.setDefaultNavigationTimeout(90_000);
    await goToTab(page, 'overview');
    await clearDatabase(page);
    await goToTab(page, 'overview');
  });

  test('guided plan flow on Today persists the daily plan for the editor and a fresh mount', async ({
    page,
  }) => {
    test.setTimeout(240_000);

    await openPlanHub(page);
    await expect(page.getByText('Plan your day · Carry-over')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Start fresh' }).click();
    await expect(page.getByText('Plan your day · Commitments')).toBeVisible();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByText('Plan your day · Priorities')).toBeVisible();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByText('Plan your day · Focus')).toBeVisible();
    // The guided card renders above the full editor, and both expose an
    // Intention field — step 3's input is the first one in DOM order.
    await page.getByRole('textbox', { name: 'Intention' }).first().fill('Protect deep work');
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByText('Plan your day · Confirm')).toBeVisible();
    await page.getByRole('button', { name: 'Save plan', exact: true }).click();
    await expect(page.getByText("Today's plan is set.")).toBeVisible({ timeout: 20_000 });

    // The full editor below the guided card re-reads the saved plan (not the
    // in-memory wizard state) — the intention input mirrors the persisted row.
    await expect(
      page.getByPlaceholder('What is the one thing that matters most today?'),
    ).toHaveValue('Protect deep work', { timeout: 15_000 });

    const oracleTodayKey = await browserLocalTodayKey(page);
    const rows = await queryRows(
      page,
      `SELECT date_key, intention, focus_target_minutes FROM daily_plans WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([
      {
        date_key: oracleTodayKey,
        intention: 'Protect deep work',
        focus_target_minutes: 25,
      },
    ]);
    const intents = await queryRows(
      page,
      `SELECT operation FROM sync_outbox WHERE entity = 'daily_plans'`,
    );
    expect(intents).toEqual([{ operation: 'create' }]);

    // Fresh app mount: the full editor still shows the saved intention.
    await returnToApp(page);
    await goToTab(page, 'overview');
    await openPlanHub(page);
    await expect(
      page.getByPlaceholder('What is the one thing that matters most today?'),
    ).toHaveValue('Protect deep work', { timeout: 20_000 });
  });

  test('guided save keeps the full editor’s later edits and completion (RA-PLAN-01)', async ({
    page,
  }) => {
    await openPlanHub(page);
    await expect(page.getByText('Plan your day · Carry-over')).toBeVisible();
    await page.getByRole('button', { name: 'More planning options' }).click();
    await page.getByRole('textbox', { name: 'Notes', exact: true }).fill('Keep these notes');
    await page.getByRole('button', { name: 'End-of-day reflection' }).click();
    await page.getByRole('textbox', { name: 'Reflection', exact: true }).fill('Completed offline');
    await page.getByRole('button', { name: 'Energy 4', exact: true }).click();
    await page.getByRole('button', { name: 'Complete Daily Plan', exact: true }).click();
    await expect(page.getByText('Plan completed.')).toBeVisible();

    await page.getByRole('button', { name: 'Start fresh', exact: true }).click();
    const next = page.getByRole('button', { name: 'Next', exact: true });
    await next.click();
    await next.click();
    await expect(page.getByText('Plan your day · Focus')).toBeVisible();
    await page
      .getByRole('textbox', { name: 'Intention', exact: true })
      .first()
      .fill('Set at guided save');
    await next.click();
    await page.getByRole('button', { name: 'Save plan', exact: true }).click();
    await expect(page.getByText("Today's plan is set.")).toBeVisible();

    const rows = await queryRows(
      page,
      'SELECT intention, notes, reflection, energy_score, status, completed_at FROM daily_plans WHERE deleted_at IS NULL',
    );
    expect(rows).toEqual([
      {
        intention: 'Set at guided save',
        notes: 'Keep these notes',
        reflection: 'Completed offline',
        energy_score: 4,
        status: 'completed',
        completed_at: expect.any(String),
      },
    ]);
  });

  test('Projects, Goals, Progress, and Timeline surfaces persist and read real rows', async ({
    page,
  }) => {
    test.setTimeout(300_000);

    // Today tab is the default; every tab control is present and switchable.
    await openPlanHub(page);
    await expect(planningHubTab(page, 'Today')).toBeVisible();
    await expect(planningHubTab(page, 'Timeline')).toBeVisible();

    // --- Projects view: create through the detail editor. ---
    await planningHubTab(page, 'Projects').click();
    await expect(page.getByText('No projects yet')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Create project' }).click();
    await page.getByPlaceholder('Project name').fill('Home renovation');
    await page.getByRole('button', { name: 'Create Project' }).click();
    await expect(
      page.getByRole('button', { name: /^Home renovation, Active, 0 percent progress/ }),
    ).toBeVisible({ timeout: 20_000 });

    // --- Goals view: create through the detail editor. ---
    await planningHubTab(page, 'Goals').click();
    await expect(page.getByText('No goals yet')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Create goal' }).click();
    await page.getByPlaceholder('Goal title').fill('Run a 5k');
    await page.getByRole('button', { name: 'Create Goal' }).click();
    await expect(page.getByRole('button', { name: /^Run a 5k, Active, 0 percent/ })).toBeVisible({
      timeout: 20_000,
    });

    // --- Progress view: the disposition-ledger Weekly Review entry and the
    // insight surface (fed live by progress.data through real SQLite). W12
    // leads with the period + narrative and keeps the full metric set behind
    // one disclosure, so the metric rows are asserted after opening it. ---
    await planningHubTab(page, 'Progress').click();
    await expect(
      page.getByRole('dialog').getByRole('button', { name: 'Open weekly review' }),
    ).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/^Last 7 days \(/)).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Show metric details' }).click();
    await expect(page.getByText('Tasks completed')).toBeVisible();
    await expect(page.getByText('Habit check-ins')).toBeVisible();

    // --- Timeline view: the real activity rows surface as feed items. ---
    await planningHubTab(page, 'Timeline').click();
    await expect(page.getByText('Created project "Home renovation"')).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText('Created goal "Run a 5k"')).toBeVisible();

    // --- Row + durable intent oracles for everything the UI just created. ---
    const projects = await queryRows(
      page,
      `SELECT name, status FROM projects WHERE deleted_at IS NULL`,
    );
    expect(projects).toEqual([{ name: 'Home renovation', status: 'active' }]);
    const goals = await queryRows(
      page,
      `SELECT title, status, progress_percent FROM goals WHERE deleted_at IS NULL`,
    );
    expect(goals).toEqual([{ title: 'Run a 5k', status: 'active', progress_percent: 0 }]);
    const projectIntents = await queryRows(
      page,
      `SELECT operation FROM sync_outbox WHERE entity = 'projects'`,
    );
    expect(projectIntents).toEqual([{ operation: 'create' }]);
    const goalIntents = await queryRows(
      page,
      `SELECT operation FROM sync_outbox WHERE entity = 'goals'`,
    );
    expect(goalIntents).toEqual([{ operation: 'create' }]);

    // Fresh mount: both rows survived restart and the list surfaces re-read them.
    await returnToApp(page);
    await goToTab(page, 'overview');
    await openPlanHub(page);
    await planningHubTab(page, 'Projects').click();
    await expect(
      page.getByRole('button', { name: /^Home renovation, Active, 0 percent progress/ }),
    ).toBeVisible({ timeout: 20_000 });
  });

  test('manual project order: move up swaps live, persists sort_order, and survives restart', async ({
    page,
  }) => {
    test.setTimeout(240_000);

    await openPlanHub(page);
    await planningHubTab(page, 'Projects').click();
    await expect(page.getByText('No projects yet')).toBeVisible({ timeout: 20_000 });

    await page.getByRole('button', { name: 'Create project' }).click();
    await page.getByPlaceholder('Project name').fill('Alpha');
    await page.getByRole('button', { name: 'Create Project' }).click();
    await expect(
      page.getByRole('button', { name: /^Alpha, Active, 0 percent progress/ }),
    ).toBeVisible({ timeout: 20_000 });

    await page.getByRole('button', { name: 'Create project' }).click();
    await page.getByPlaceholder('Project name').fill('Beta');
    await page.getByRole('button', { name: 'Create Project' }).click();
    await expect(
      page.getByRole('button', { name: /^Beta, Active, 0 percent progress/ }),
    ).toBeVisible({ timeout: 20_000 });

    const rowButtons = page.getByRole('button', { name: /percent progress/ });
    await expect(rowButtons).toHaveCount(2);
    await expect(rowButtons.first()).toHaveText(/Alpha/);

    // Manual sort is the default and no filter is active → move controls show.
    await page.getByRole('button', { name: 'Move Beta up' }).click();
    await expect(rowButtons.first()).toHaveText(/Beta/, { timeout: 20_000 });

    // Row + durable intent oracles (UI steps are done — queryRows navigates away).
    const order = await queryRows(
      page,
      `SELECT name, sort_order FROM projects WHERE deleted_at IS NULL ORDER BY sort_order ASC`,
    );
    expect(order).toEqual([
      { name: 'Beta', sort_order: 1 },
      { name: 'Alpha', sort_order: 2 },
    ]);
    const intents = await queryRows(
      page,
      `SELECT id, operation FROM sync_outbox WHERE entity = 'projects'`,
    );
    expect(intents).toHaveLength(2);
    expect(new Set(intents.map((intent) => intent.operation))).toEqual(new Set(['update']));

    // Fresh mount: the manual order re-reads from SQLite, not component state.
    await returnToApp(page);
    await goToTab(page, 'overview');
    await openPlanHub(page);
    await planningHubTab(page, 'Projects').click();
    const afterRestart = page.getByRole('button', { name: /percent progress/ });
    await expect(afterRestart.first()).toHaveText(/Beta/, { timeout: 20_000 });
  });

  test('plan history: confirmed delete removes the plan durably and clears the editor', async ({
    page,
  }) => {
    test.setTimeout(240_000);

    // Seed the plan directly so the journey proves the delete contract without
    // depending on the guided-vs-editor create path (covered by test 1).
    const dateKey = await browserLocalTodayKey(page);
    await runSql(
      page,
      `INSERT INTO daily_plans (id, date_key, intention, status, created_at, updated_at)
       VALUES ('dplan_e2e_delete', '${dateKey}', 'Plan to delete', 'committed',
               '2026-09-10T00:00:00.000Z', '2026-09-10T00:00:00.000Z')`,
    );
    await returnToApp(page);
    await goToTab(page, 'overview');
    await openPlanHub(page);

    // The full editor sits below the guided card and both share the Intention
    // placeholder; the editor is the last one in DOM order.
    const intentionInput = page
      .getByPlaceholder('What is the one thing that matters most today?')
      .last();
    await expect(intentionInput).toHaveValue('Plan to delete', { timeout: 20_000 });

    await page.getByRole('button', { name: 'Plan history' }).click();
    const entry = page.getByRole('button', { name: `Plan for ${dateKey}, Committed` });
    await expect(entry).toBeVisible({ timeout: 20_000 });
    await entry.click();

    // Cancelling leaves the plan and the editor untouched.
    await page.getByRole('button', { name: `Delete plan for ${dateKey}` }).click();
    await expect(page.getByText('Delete daily plan', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(entry).toBeVisible();
    await expect(intentionInput).toHaveValue('Plan to delete');

    // Confirmed delete removes the entry, refreshes the editor, and persists
    // the tombstone with a coalesced durable delete intent.
    await page.getByRole('button', { name: `Delete plan for ${dateKey}` }).click();
    await expect(page.getByText('Delete daily plan', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Delete plan', exact: true }).click();
    await expect(page.getByText(/No past plans yet/)).toBeVisible({ timeout: 20_000 });
    await expect(intentionInput).toHaveValue('', { timeout: 20_000 });

    const rows = await queryRows(
      page,
      `SELECT deleted_at FROM daily_plans WHERE id = 'dplan_e2e_delete'`,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.deleted_at).not.toBeNull();
    const live = await queryRows(page, `SELECT id FROM daily_plans WHERE deleted_at IS NULL`);
    expect(live).toHaveLength(0);
    const intents = await queryRows(
      page,
      `SELECT operation FROM sync_outbox WHERE entity = 'daily_plans'`,
    );
    expect(intents).toEqual([{ operation: 'delete' }]);
  });
});
