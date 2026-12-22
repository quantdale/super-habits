import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp } from './helpers/dbHarness';
import { seedFixture, seedSql } from './helpers/seed';

async function seedTodoHeavyV2(page: Page) {
  await seedFixture(page, 'HEAVY');
  const rows = Array.from({ length: 320 }, (_, index) => {
    const done = index >= 160;
    const title = done ? `History task ${index - 159}` : `Task HEAVY ${index + 201}`;
    return `INSERT INTO todos (id,title,completed,completed_at,priority,sort_order,created_at,updated_at)
      VALUES ('todo_heavy_extra_${index}','${title}',${done ? 1 : 0},${done ? "'2026-01-01T00:00:00Z'" : 'NULL'},'normal',${index + 201},'2026-01-01T00:00:00Z','2026-01-01T00:00:00Z');`;
  });
  await seedSql(page, rows.join('\n'));
  await returnToApp(page);
  await goToTab(page, 'todos');
  const panel = page.locator('#sh-section-panel-todos');
  await expect(panel.getByRole('checkbox', { name: /^Complete / }).first()).toBeVisible({
    timeout: 20_000,
  });
  const todayLabel =
    (await panel.getByRole('button', { name: /^Open \(\d+\)$/ }).getAttribute('aria-label')) ?? '';
  const completedLabel =
    (await panel.getByRole('button', { name: /^Completed \(\d+\)$/ }).getAttribute('aria-label')) ??
    '';
  const open = Number(todayLabel.match(/\((\d+)\)/)?.[1] ?? 0);
  const completed = Number(completedLabel.match(/\((\d+)\)/)?.[1] ?? 0);
  expect(open).toBeGreaterThan(200);
  expect(completed).toBeGreaterThan(200);
  return { open, completed, seeded: 520 };
}

test.describe('W6.5 To Do convergence', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'todos');
    await clearDatabase(page);
    await goToTab(page, 'todos');
  });

  test('standard row density and 44pt touch targets on mobile viewport', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const titles = [
      'Plain task',
      'Task with metadata',
      'Call insurance about the renewed policy premium schedule',
      'Review insurance and confirm the quarterly billing schedule',
    ];
    await seedSql(
      page,
      titles
        .map(
          (title, i) =>
            `INSERT INTO todos (id,title,completed,priority,sort_order,created_at,updated_at) VALUES ('todo_density_${i}','${title}',0,'${i % 2 ? 'urgent' : 'normal'}',${i},'2026-01-01T00:00:00Z','2026-01-01T00:00:00Z');`,
        )
        .join('\n'),
    );
    await returnToApp(page);
    await goToTab(page, 'todos');
    const panel = page.locator('#sh-section-panel-todos');
    const measurements = [];
    for (const title of titles) {
      const checkbox = panel.getByRole('checkbox', { name: `Complete ${title}`, exact: true });
      const actions = panel.getByRole('button', { name: `Actions for ${title}`, exact: true });
      await expect(checkbox).toBeVisible();
      await expect(actions).toBeVisible();
      const row = checkbox.locator('xpath=ancestor::*[starts-with(@id, "row-")][1]');
      measurements.push({
        title,
        row: (await row.boundingBox())?.height,
        checkbox: (await checkbox.boundingBox())?.height,
        actions: (await actions.boundingBox())?.height,
      });
    }
    await testInfo.attach('todo-row-geometry.json', {
      body: JSON.stringify(measurements, null, 2),
      contentType: 'application/json',
    });
    for (const m of measurements) {
      expect(m.row).toBeGreaterThanOrEqual(48);
      expect(Number(m.checkbox!.toFixed(3))).toBeGreaterThanOrEqual(44);
      expect(Number(m.actions!.toFixed(3))).toBeGreaterThanOrEqual(44);
    }
  });

  test('HEAVY completed pagination bounds rendered history, loads more, and switches back safely', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const volume = await seedTodoHeavyV2(page);
    const panel = page.locator('#sh-section-panel-todos');
    const completedChip = panel.getByRole('button', { name: /^Completed \(\d+\)$/ });
    const todayChip = panel.getByRole('button', { name: /^Open \(\d+\)$/ });

    await completedChip.click();
    const reopenChecks = panel.getByRole('checkbox', { name: /^Reopen / });
    await expect(reopenChecks.first()).toBeVisible({ timeout: 15_000 });
    const initialWindow = await reopenChecks.count();
    expect(initialWindow).toBe(30);
    expect(initialWindow).toBeLessThan(volume.completed);

    const showMore = panel.getByRole('button', { name: /^Show more \(\d+ remaining\)$/ });
    await expect(showMore).toBeVisible();
    await showMore.click();
    await expect(reopenChecks).toHaveCount(60);

    await todayChip.click();
    await expect(reopenChecks).toHaveCount(0);
    await testInfo.attach('heavy-completed.json', {
      body: JSON.stringify({ ...volume, initialWindow, expandedWindow: 60 }),
      contentType: 'application/json',
    });
  });

  test('manual reorder writes the full pending sort_order after viewing Completed', async ({
    page,
  }) => {
    const panel = page.locator('#sh-section-panel-todos');
    const input = panel.getByPlaceholder('Add a task...', { exact: true });
    for (const title of ['Order Alpha', 'Order Beta', 'Order Gamma', 'Order Done']) {
      await input.fill(title);
      await panel.getByRole('button', { name: 'Add', exact: true }).click();
      await expect(panel.getByText(title, { exact: true }).first()).toBeVisible({
        timeout: 10_000,
      });
    }

    await panel.getByRole('checkbox', { name: 'Complete Order Done', exact: true }).click();
    await expect(panel.getByRole('button', { name: 'Open (3)', exact: true })).toBeVisible({
      timeout: 10_000,
    });

    // Visit Completed, verify Order Done, then return to Today.
    await panel.getByRole('button', { name: 'Completed (1)', exact: true }).click();
    await expect(
      panel.getByRole('checkbox', { name: 'Reopen Order Done', exact: true }),
    ).toBeVisible();
    await panel.getByRole('button', { name: 'Open (3)', exact: true }).click();
    await expect(
      panel.getByRole('checkbox', { name: 'Reopen Order Done', exact: true }),
    ).toHaveCount(0);

    // Move Order Alpha down twice: [Alpha, Beta, Gamma] -> [Beta, Gamma, Alpha].
    const initialOrder = await panel
      .getByRole('checkbox', { name: /^Complete Order / })
      .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
    const firstTitle = initialOrder[0]!.replace(/^Complete /, '');
    const secondTitle = initialOrder[1]!.replace(/^Complete /, '');
    const thirdTitle = initialOrder[2]!.replace(/^Complete /, '');

    await panel.getByRole('button', { name: `Actions for ${firstTitle}`, exact: true }).click();
    await panel.getByRole('button', { name: 'Move down', exact: true }).click();
    await expect
      .poll(() =>
        panel
          .getByRole('checkbox', { name: /^Complete Order / })
          .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label'))),
      )
      .toEqual([`Complete ${secondTitle}`, `Complete ${firstTitle}`, `Complete ${thirdTitle}`]);

    await panel.getByRole('button', { name: 'Move down', exact: true }).press('Enter');
    await expect
      .poll(() =>
        panel
          .getByRole('checkbox', { name: /^Complete Order / })
          .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label'))),
      )
      .toEqual([`Complete ${secondTitle}`, `Complete ${thirdTitle}`, `Complete ${firstTitle}`]);

    // The arrow just pressed is disabled at the end, so focus moves to the other one.
    await expect(panel.getByRole('button', { name: 'Move up', exact: true })).toBeFocused();

    // Wait for the serialized reorder write to commit before queryRows navigates away to the DB harness.
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.dataset.todosReorderPending ?? 'false'),
      )
      .toBe('false');

    await expect
      .poll(async () => {
        const rows = await queryRows(
          page,
          `SELECT title, sort_order FROM todos WHERE deleted_at IS NULL AND completed = 0 ORDER BY sort_order ASC`,
        );
        return rows.map((r) => r.title);
      })
      .toEqual([secondTitle, thirdTitle, firstTitle]);
  });

  test('delete confirmation and cancellation preserve soft-delete and outbox semantics', async ({
    page,
  }) => {
    await seedSql(
      page,
      `INSERT INTO todos (id,title,completed,priority,sort_order,created_at,updated_at) VALUES
       ('todo_conv_1','Target delete task',0,'urgent',0,'2026-01-01T00:00:00Z','2026-01-01T00:00:00Z'),
       ('todo_conv_2','Keep neighbour task',0,'normal',1,'2026-01-01T00:00:00Z','2026-01-01T00:00:00Z');`,
    );
    await returnToApp(page);
    await goToTab(page, 'todos');
    const panel = page.locator('#sh-section-panel-todos');

    // Open delete confirmation and Cancel -> task remains untouched.
    await panel
      .getByRole('button', { name: 'Actions for Target delete task', exact: true })
      .click();
    await panel.getByRole('button', { name: 'Delete Target delete task', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Remove Task' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(panel.getByText('Target delete task', { exact: true })).toBeVisible();

    // Cancelling returns to the open action row, with focus on Delete.
    const deleteAction = panel.getByRole('button', {
      name: 'Delete Target delete task',
      exact: true,
    });
    await expect(deleteAction).toBeFocused();

    // Confirm deletion -> tombstones target and enqueues delete outbox, neighbour untouched.
    await deleteAction.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete Task', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 10_000 });
    await expect(panel.getByText('Target delete task', { exact: true })).toHaveCount(0);
    await expect(panel.getByText('Keep neighbour task', { exact: true })).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT id, deleted_at IS NOT NULL AS deleted FROM todos ORDER BY id ASC`,
    );
    expect(rows).toEqual([
      { id: 'todo_conv_1', deleted: 1 },
      { id: 'todo_conv_2', deleted: 0 },
    ]);
    const outbox = await queryRows(
      page,
      `SELECT operation FROM sync_outbox WHERE entity = 'todos' AND id = 'todo_conv_1'`,
    );
    expect(outbox).toEqual([{ operation: 'delete' }]);
  });
});
