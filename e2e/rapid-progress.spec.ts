import { expect, test, type Page } from './fixtures';
import { clearDatabase } from './helpers/db';
import { returnToApp, runSql } from './helpers/dbHarness';
import { goToTab } from './helpers/navigation';
import { switchSection } from './helpers/oracles';

/**
 * Items ticked faster than they save. Every press lands in one tick, so each one sees the same
 * rendered list; what is announced must still follow the saves, in order.
 */
const AT = '2026-01-01T00:00:00Z';
const COLLECTED = 'Monument Complete & Collected!';

type Recorder = Window & { __announced?: string[] };

/** Records every message that reached the screen, however briefly. */
async function recordMessages(page: Page) {
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as Recorder).__announced = seen;
    let last = '';
    const read = () => {
      const text = Array.from(document.querySelectorAll('[aria-live], [role="dialog"]'))
        .map((el) => (el as HTMLElement).innerText.trim())
        .filter((value) => /!|Stage|omplete|Extra|Not updated/.test(value))
        .join('\n');
      if (text && text !== last) seen.push(text);
      last = text;
    };
    new MutationObserver(read).observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  });
}

const messages = (page: Page) => page.evaluate(() => (window as Recorder).__announced ?? []);

const shown = async (page: Page, text: RegExp) =>
  (await messages(page)).filter((message) => text.test(message)).length;

/** Presses the named controls in one tick, before anything can save or render. */
async function pressTogether(page: Page, panel: string, names: string[]) {
  await page.locator(`#sh-section-panel-${panel}`).evaluate((root, labels) => {
    const controls = labels.map((label) => {
      const control = root.querySelector<HTMLElement>(`[aria-label="${label}"]`);
      if (!control) throw new Error(`No control named ${label}`);
      return control;
    });
    controls.forEach((control) => control.click());
  }, names);
}

async function seedHabits(page: Page, targets: number[]) {
  await runSql(
    page,
    `INSERT INTO habits (id,name,target_per_day,category,icon,color,created_at,updated_at) VALUES
       ${targets.map((target, n) => `('habit_fast_${n + 1}','Fast ${n + 1}',${target},'anytime','spa','#10B981','${AT}','${AT}')`).join(',')};
     INSERT INTO todos (id,title,completed,priority,sort_order,created_at,updated_at)
       VALUES ('todo_left','Left over',0,'normal',1,'${AT}','${AT}');`,
  );
  await returnToApp(page);
}

/** `done` finished tasks, then `open` tasks named Next 1, Next 2, … */
async function seedTasks(page: Page, done: number, open: number) {
  const rows = [
    ...Array.from(
      { length: done },
      (_, n) => `('todo_old_${n}','Old ${n}',1,'${AT}','normal',${n + 100},'${AT}','${AT}')`,
    ),
    ...Array.from(
      { length: open },
      (_, n) => `('todo_next_${n + 1}','Next ${n + 1}',0,NULL,'normal',${n + 1},'${AT}','${AT}')`,
    ),
  ];
  await runSql(
    page,
    `INSERT INTO todos (id,title,completed,completed_at,priority,sort_order,created_at,updated_at)
       VALUES ${rows.join(',')};`,
  );
  await returnToApp(page);
}

test.beforeEach(async ({ page }) => {
  await goToTab(page, 'overview');
  await clearDatabase(page);
});

for (const panel of ['overview', 'habits'] as const) {
  test(`check-ins pressed together on ${panel} collect the monument once`, async ({ page }) => {
    await seedHabits(page, [1, 1, 1, 1, 1, 1, 1, 1]);
    await switchSection(page, panel);
    await recordMessages(page);
    // Six of eight is the 75% that collects.
    await pressTogether(
      page,
      panel,
      [1, 2, 3, 4, 5, 6].map((n) => `Check in: Fast ${n}`),
    );
    await expect.poll(() => shown(page, new RegExp(COLLECTED))).toBe(1);
    // The message stays long enough to be read.
    await expect(page.getByText(COLLECTED, { exact: true })).toBeVisible();

    await page.waitForTimeout(3_000);
    await page
      .locator(`#sh-section-panel-${panel}`)
      .getByRole('button', { name: 'Check in: Fast 7' })
      .click();
    await expect.poll(() => shown(page, /Extra \d of 4/)).toBe(1);
    expect(await shown(page, new RegExp(COLLECTED))).toBe(1);
  });
}

test('undo and redo pressed together announce the crossing once', async ({ page }) => {
  await seedHabits(page, [3, 1]);
  await switchSection(page, 'habits');
  const habits = page.locator('#sh-section-panel-habits');
  await habits.getByRole('button', { name: 'Check in: Fast 2' }).click();
  await expect(habits.getByRole('button', { name: 'Completed: Fast 2' })).toBeVisible();
  await habits.getByRole('button', { name: '+1 (0/3) Fast 1' }).click();
  await expect(habits.getByRole('button', { name: '+1 (1/3) Fast 1' })).toBeVisible();
  await page.waitForTimeout(3_000);
  await recordMessages(page);

  // 1/3 → 0/3 → 1/3 → 2/3: only the last press passes 75%.
  await pressTogether(page, 'habits', [
    'Undo check-in for Fast 1',
    '+1 (1/3) Fast 1',
    '+1 (1/3) Fast 1',
  ]);
  await expect(habits.getByRole('button', { name: '+1 (2/3) Fast 1' })).toBeVisible();
  await expect.poll(() => shown(page, new RegExp(COLLECTED))).toBe(1);
  await page.waitForTimeout(500);
  expect(await shown(page, new RegExp(COLLECTED))).toBe(1);
  expect(await shown(page, /Not updated/)).toBe(0);
});

for (const [panel, boundary] of [
  ['todos', 20],
  ['todos', 40],
  ['overview', 20],
] as const) {
  test(`tasks pressed together on ${panel} grow the plant past ${boundary} once`, async ({
    page,
  }) => {
    await seedTasks(page, boundary - 2, 5);
    await switchSection(page, panel);
    await recordMessages(page);
    await pressTogether(page, panel, ['Complete Next 1', 'Complete Next 2', 'Complete Next 3']);
    await expect.poll(() => shown(page, / Matured!/)).toBe(1);
    await expect(page.getByText(/ Matured!$/)).toBeVisible();
    expect((await messages(page)).join('\n')).toContain(`Plant #${boundary / 20} reached 20/20`);
    await expect(page.getByRole('checkbox', { name: 'Complete Next 3' })).toHaveCount(0);
    await page.waitForTimeout(3_000);

    // The next one is the second task of the next plant.
    await page
      .locator(`#sh-section-panel-${panel}`)
      .getByRole('checkbox', { name: 'Complete Next 4' })
      .click();
    await expect
      .poll(() => shown(page, panel === 'todos' ? /Stage 2\/20/ : /Next 4/))
      .toBeGreaterThan(0);
    expect(await shown(page, / Matured!/)).toBe(1);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
}

test('the 19th and 20th task pressed together name both steps and celebrate once', async ({
  page,
}) => {
  await seedTasks(page, 18, 2);
  await switchSection(page, 'todos');
  await recordMessages(page);
  await pressTogether(page, 'todos', ['Complete Next 1', 'Complete Next 2']);
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/ Matured!$/)).toBeVisible();
  await expect(dialog).toContainText('All done today!');
  expect((await messages(page)).join('\n')).toContain('Stage 19/20');
  await dialog.getByRole('button', { name: 'Admire Conservatory' }).click();
  await expect(dialog).toHaveCount(0);

  // Reopening and finishing it again repeats the notice, not the celebration.
  const tasks = page.locator('#sh-section-panel-todos');
  await tasks.getByRole('button', { name: /^Completed/ }).click();
  await tasks.getByRole('checkbox', { name: 'Reopen Next 2' }).click();
  await tasks.getByRole('button', { name: /^Open/ }).first().click();
  await tasks.getByRole('checkbox', { name: 'Complete Next 2' }).click();
  await expect(page.getByText(/ Matured!$/)).toBeVisible();
  await expect(dialog).toHaveCount(0);
});

test('Today finishes the last two tasks with one celebration', async ({ page }) => {
  await seedTasks(page, 3, 2);
  await switchSection(page, 'overview');
  await recordMessages(page);
  await pressTogether(page, 'overview', ['Complete Next 1', 'Complete Next 2']);
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('All done today!', { exact: true })).toBeVisible();
  const all = await messages(page);
  expect(all[0]).toContain('Next 1');
  expect(all[0]).not.toContain('All done today!');
});
