import { test, expect, type Page } from './fixtures';
import { ensureDbContext, queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { goToTab } from './helpers/navigation';
import { seedFixture } from './helpers/seed';
import { switchSection } from './helpers/oracles';

/**
 * Design constitution, "Budget the usable viewport": the daily work must be
 * usable before scrolling. A row counts only when its whole name and its whole
 * action sit inside the scroll viewport, above the dock. Copy, order, colour and
 * pixel positions are free to change.
 */
const PHONE = { width: 390, height: 844 };
const LONG = 'Walk the long winding trail past the river and write a reflection';

async function seedBusyDay(page: Page): Promise<{ habits: string[]; tasks: string[] }> {
  await seedFixture(page, 'TYPICAL');
  await ensureDbContext(page);
  // Unique names, so a row is found by its own text. One long name of each kind.
  await runSql(
    page,
    `UPDATE habits SET name = 'Habit ' || rowid WHERE deleted_at IS NULL;
     UPDATE habits SET name = '${LONG}' WHERE rowid = (SELECT MIN(rowid) FROM habits WHERE deleted_at IS NULL);
     UPDATE todos SET title = 'Task ' || rowid WHERE deleted_at IS NULL;
     UPDATE todos SET title = '${LONG} twice' WHERE rowid = (SELECT MIN(rowid) FROM todos WHERE deleted_at IS NULL AND completed = 0);`,
  );
  const names = async (sql: string) => (await queryRows(page, sql)).map((row) => String(row.name));
  const habits = await names('SELECT name FROM habits WHERE deleted_at IS NULL');
  const tasks = await names(
    'SELECT title AS name FROM todos WHERE deleted_at IS NULL AND completed = 0',
  );
  await returnToApp(page);
  return { habits, tasks };
}

async function wholeRows(
  page: Page,
  panelId: string,
  names: string[],
  kind: 'habit' | 'task',
): Promise<string[]> {
  return page.locator(`#${panelId}`).evaluate(
    (panel, input) => {
      const dock = document.querySelector('[aria-label="Section tabs"]')!.getBoundingClientRect();
      const inView = (el: Element) => {
        const box = el.getBoundingClientRect();
        let scroller = el.parentElement;
        while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) {
          scroller = scroller.parentElement;
        }
        const top = scroller ? scroller.getBoundingClientRect().top : 0;
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return (
          box.height > 0 &&
          box.top >= top &&
          box.bottom <= dock.top &&
          box.left >= 0 &&
          box.right <= innerWidth &&
          !!hit &&
          (el.contains(hit) || hit.contains(el))
        );
      };
      const texts = Array.from(panel.querySelectorAll('*')).filter((el) => !el.children.length);
      const isOther = (el: Element, name: string) => {
        const text = el.textContent?.trim() ?? '';
        return text !== name && input.names.includes(text);
      };
      return input.names.filter((name) =>
        texts
          .filter((el) => el.textContent?.trim() === name)
          .some((text) => {
            let row = text.parentElement;
            let action: Element | undefined;
            while (row && row !== panel && !action) {
              // Never borrow a neighbouring row's control.
              const own = row;
              if (texts.some((el) => own.contains(el) && isOther(el, name))) break;
              action =
                input.kind === 'task'
                  ? (row.querySelector('[role="checkbox"]') ?? undefined)
                  : // Any control in the row except the one that wraps its name to open details.
                    Array.from(row.querySelectorAll('[role="button"]')).find(
                      (el) =>
                        !el.contains(text) && !/^open /i.test(el.getAttribute('aria-label') ?? ''),
                    );
              row = row.parentElement;
            }
            return !!action && inView(text) && inView(action);
          }),
      );
    },
    { names, kind },
  );
}

test('daily work is usable before scrolling at 390x844', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await goToTab(page, 'overview');
  const { habits, tasks } = await seedBusyDay(page);
  const visible = async (tab: 'overview' | 'habits' | 'todos', kind: 'habit' | 'task') =>
    (await wholeRows(page, `sh-section-panel-${tab}`, kind === 'habit' ? habits : tasks, kind))
      .length;

  await switchSection(page, 'overview');
  await expect.poll(() => visible('overview', 'habit')).toBeGreaterThanOrEqual(1);
  await expect.poll(() => visible('overview', 'task')).toBeGreaterThanOrEqual(1);
  await switchSection(page, 'habits');
  await expect.poll(() => visible('habits', 'habit')).toBeGreaterThanOrEqual(2);
  await switchSection(page, 'todos');
  await expect.poll(() => visible('todos', 'task')).toBeGreaterThanOrEqual(2);
});

test('the offline notice leaves the navigation uncovered', async ({ page, context }) => {
  await goToTab(page, 'overview');
  await context.setOffline(true);
  await page.evaluate(() =>
    (navigator as { connection?: EventTarget }).connection?.dispatchEvent(new Event('change')),
  );
  const notice = page.getByText('Offline — changes stay on this device', { exact: true });
  for (const width of [360, 390, 430, 768, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(notice).toBeVisible();
    const covered = await notice.evaluate((text) => {
      const pill = text.parentElement!.getBoundingClientRect();
      return Array.from(
        document.querySelectorAll<HTMLElement>('button, [role="button"], [role="tab"]'),
      )
        .filter((el) => {
          const box = el.getBoundingClientRect();
          return (
            box.width > 0 &&
            box.left < pill.right &&
            box.right > pill.left &&
            box.top < pill.bottom &&
            box.bottom > pill.top
          );
        })
        .map((el) => el.getAttribute('aria-label') ?? el.textContent);
    });
    expect(covered, `at ${width}px`).toEqual([]);
  }
  await context.setOffline(false);
});

test('the greeting stays clear of the Focus button at every wide width', async ({ page }) => {
  // The longest greeting.
  await page.clock.setFixedTime(new Date('2026-08-12T14:00:00'));
  await goToTab(page, 'overview');
  const panel = page.locator('#sh-section-panel-overview');
  const greeting = panel.getByRole('heading', { name: 'Good afternoon', exact: true });
  const start = panel.getByRole('button', { name: /^Start \d+m Focus$|^Open Focus/ });
  const widths = [675, 683, 700, 768, 980, 986, 1024, 1366, 1440, 1920];
  // The last pass has a session running, whose button is the longer one.
  for (const [index, width] of [...widths, ...widths].entries()) {
    if (index === widths.length) {
      await start.click();
      await switchSection(page, 'overview');
      await expect(start).toContainText('Open Focus · 25 min left');
    }
    await page.setViewportSize({ width, height: 900 });
    await expect(greeting).toBeVisible();
    const gap = await greeting.evaluate(
      (heading, button) => {
        const range = document.createRange();
        range.selectNodeContents(heading);
        const text = range.getBoundingClientRect();
        const box = button!.getBoundingClientRect();
        const apart = box.left - text.right;
        return text.bottom <= box.top || text.top >= box.bottom ? Infinity : apart;
      },
      await start.elementHandle(),
    );
    expect(gap, `at ${width}px`).toBeGreaterThan(7);
  }
});
