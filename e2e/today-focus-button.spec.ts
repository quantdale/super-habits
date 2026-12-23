import { expect, test, type Page } from './fixtures';
import { installClock } from './helpers/clock';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { goToTab } from './helpers/navigation';
import { switchSection } from './helpers/oracles';

const MIN = 60_000;
const AT = '2026-08-01T00:00:00Z';

const today = (page: Page) => page.locator('#sh-section-panel-overview');
const focus = (page: Page) => page.locator('#sh-section-panel-pomodoro');

/** The one Focus button on Today: what it shows and what it is called. */
async function expectButton(page: Page, label: string, name: string) {
  const button = today(page).getByRole('button', { name, exact: true });
  await expect(button).toHaveCount(1);
  await expect(button).toContainText(label);
  await expect(today(page).getByRole('button', { name: /Start \d+m Focus/ })).toHaveCount(
    label.startsWith('Start') ? 1 : 0,
  );
  return button;
}

for (const width of [390, 1366]) {
  test(`Today names the session that exists and never starts another at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await installClock(page, new Date('2026-08-10T09:00:00.000Z'));
    await goToTab(page, 'overview');
    await clearDatabase(page);
    await runSql(
      page,
      `INSERT INTO todos (id,title,completed,priority,sort_order,created_at,updated_at)
         VALUES ('todo_focus','Write the brief',0,'normal',1,'${AT}','${AT}');`,
    );
    await returnToApp(page);
    await switchSection(page, 'overview');
    await expectButton(page, 'Start 25m Focus', 'Start 25m Focus');

    // A session on a task, which the button must leave alone.
    await today(page)
      .getByRole('button', { name: 'Focus on Write the brief', exact: true })
      .click();
    await focus(page).getByRole('button', { name: 'Start', exact: true }).click();
    await expect(focus(page).getByText('Running, 25 min session')).toBeVisible();
    await page.clock.fastForward(12 * MIN);
    await switchSection(page, 'overview');
    const running = await expectButton(
      page,
      'Open Focus · 13 min left',
      'Open Focus, session running',
    );
    const box = (await running.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);

    const taskKept = focus(page).getByRole('button', { name: 'Change task, now Write the brief' });
    await running.click();
    await expect(focus(page).getByText('Running, 25 min session')).toBeVisible();
    await expect(taskKept).toBeVisible();
    await expect(focus(page).getByText(/Your session is still going/)).toHaveCount(0);

    await focus(page).getByRole('button', { name: 'Pause', exact: true }).click();
    const paused = focus(page).getByText(/^Paused, .+ left$/);
    await expect(paused).toBeVisible();
    const left = (await paused.textContent())!;
    await switchSection(page, 'overview');
    await (await expectButton(page, 'Paused · Open Focus', 'Paused · Open Focus')).click();
    // Opening does not resume.
    await expect(focus(page).getByText(left, { exact: true })).toBeVisible();

    await focus(page).getByRole('button', { name: 'Resume', exact: true }).click();
    await page.clock.fastForward(16 * MIN);
    await switchSection(page, 'overview');
    await (
      await expectButton(page, 'Open Focus · 3 min over', 'Open Focus, session running over')
    ).click();
    await expect(taskKept).toBeVisible();

    // A reload finds the same session, and nothing was logged on the way.
    await returnToApp(page);
    await switchSection(page, 'overview');
    await expectButton(page, 'Open Focus · 3 min over', 'Open Focus, session running over');
    expect(await queryRows(page, 'SELECT id FROM pomodoro_sessions')).toEqual([]);
  });
}
