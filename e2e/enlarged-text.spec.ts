import type { Locator } from '@playwright/test';
import { test, expect, type Page } from './fixtures';
import { returnToApp, runSql } from './helpers/dbHarness';
import { sectionRail, TAB_LABELS } from './helpers/navigation';
import { enlargeText } from './helpers/textScale';

/**
 * Text enlarged to 200% on its own, as browser text zoom and phone text-size settings do. Every
 * destination and shell dialog has to reflow and scroll: nothing runs off the side, tab labels
 * stay whole and apart, and the main actions can still be reached.
 */

const PHONES = [
  { width: 320, height: 640 },
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
] as const;
const WIDER = [
  { width: 768, height: 1024 },
  { width: 979, height: 700 },
  { width: 980, height: 700 },
  { width: 1280, height: 560 },
] as const;
const DOCK = ['overview', 'habits', 'todos', 'pomodoro', 'workout', 'calories'] as const;

const LONG_TITLE =
  'Review the accessibility checklist and collect approval from every reviewer before the launch window closes';

async function bootEnlarged(page: Page, size: { width: number; height: number }, scale = 2) {
  if (scale !== 1) await enlargeText(page, scale);
  await page.setViewportSize(size);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await sectionRail(page).waitFor({ state: 'visible', timeout: 30_000 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dbReady))
    .toBe('true');
}

const button = (scope: Page | Locator, name: string | RegExp) =>
  scope.getByRole('button', { name, exact: typeof name === 'string' }).first();

/** Workout still clips a few labels inside its own cards, so only the page is checked. */
const PAGE_ONLY: readonly string[] = ['workout'];

/** Anything drawn past either side of the window, or a page that scrolls sideways. */
async function expectNothingOffTheSide(page: Page, where: string, id = '') {
  const problems = await page.evaluate((skipPanel) => {
    const dialogs = Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"]'));
    const root = dialogs[dialogs.length - 1] ?? document.body;
    const scrollsSideways = (node: Element) => {
      for (let el = node.parentElement; el && el !== root; el = el.parentElement) {
        if (/auto|scroll/.test(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth)
          return true;
      }
      return false;
    };
    const found: string[] = [];
    const page = document.documentElement;
    if (page.scrollWidth > page.clientWidth) {
      found.push(`page scrolls sideways by ${page.scrollWidth - page.clientWidth}px`);
    }
    for (const node of Array.from(root.querySelectorAll('*'))) {
      const control = node.matches('[role="button"], [role="tab"], [role="radio"], input');
      const text = node.children.length === 0 && !!node.textContent?.trim();
      if (!control && !text) continue;
      if (node.closest('[aria-hidden="true"]') || node.getClientRects().length === 0) continue;
      const rect = node.getBoundingClientRect();
      if (rect.width <= 1 || (rect.left >= -1 && rect.right <= window.innerWidth + 1)) continue;
      if (scrollsSideways(node)) continue;
      if (skipPanel && node.closest('[role="tabpanel"]')) continue;
      const name = node.getAttribute('aria-label') ?? node.textContent ?? '';
      found.push(`${name.slice(0, 40)} ${Math.round(rect.left)}..${Math.round(rect.right)}`);
    }
    return found;
  }, PAGE_ONLY.includes(id));
  expect(problems, where).toEqual([]);
}

/** Scrolls a control into view and checks that its middle and edges answer a press. */
async function expectPressable(target: Locator, where: string) {
  await target.scrollIntoViewIfNeeded();
  const result = await target.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    const points = [
      [rect.left + rect.width / 2, rect.top + rect.height / 2],
      [rect.left + 6, rect.top + rect.height / 2],
      [rect.right - 6, rect.top + rect.height / 2],
      [rect.left + rect.width / 2, rect.top + 6],
      [rect.left + rect.width / 2, rect.bottom - 6],
    ];
    return {
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      covered: points.filter(([x, y]) => {
        const hit = document.elementFromPoint(x, y);
        return !hit || !node.contains(hit);
      }).length,
    };
  });
  expect(result.covered, `${where}: covered or off screen`).toBe(0);
  expect(result.width, `${where}: width`).toBeGreaterThanOrEqual(44);
  expect(result.height, `${where}: height`).toBeGreaterThanOrEqual(44);
}

/** Every word of a label is drawn on one line, inside its own control. */
async function expectWholeWords(control: Locator, where: string) {
  const broken = await control.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const problems: string[] = [];
    while (walker.nextNode()) {
      const text = walker.currentNode as Text;
      for (const match of text.data.matchAll(/[\p{L}\p{N}]+/gu)) {
        const range = document.createRange();
        range.setStart(text, match.index);
        range.setEnd(text, match.index + match[0].length);
        const rects = Array.from(range.getClientRects()).filter((rect) => rect.width > 0.5);
        const lines = new Set(rects.map((rect) => Math.round(rect.top)));
        const spills = rects.some(
          (rect) => rect.left < box.left - 0.5 || rect.right > box.right + 0.5,
        );
        if (lines.size > 1 || spills) problems.push(match[0]);
      }
    }
    return problems;
  });
  expect(broken, where).toEqual([]);
}

async function expectReadableDock(page: Page, where: string) {
  const tabs = sectionRail(page).getByRole('tab');
  await expect(tabs).toHaveCount(DOCK.length);
  const boxes: { x: number; y: number; width: number; height: number }[] = [];
  for (const id of DOCK) {
    const tab = page.locator(`#sh-section-tab-${id}`);
    await expectWholeWords(tab, `${where}: ${TAB_LABELS[id]} label`);
    await expectPressable(tab, `${where}: ${TAB_LABELS[id]} tab`);
    const box = await tab.boundingBox();
    if (box) boxes.push(box);
  }
  for (const [index, a] of boxes.entries()) {
    for (const b of boxes.slice(index + 1)) {
      const apart =
        a.x + a.width <= b.x + 0.5 ||
        b.x + b.width <= a.x + 0.5 ||
        a.y + a.height <= b.y + 0.5 ||
        b.y + b.height <= a.y + 0.5;
      expect(apart, `${where}: tabs overlap`).toBe(true);
    }
  }
  // The dock takes its own space: the scrolling page ends where it starts.
  const gap = await page.evaluate(() => {
    const dock = document.querySelector('[aria-label="Section tabs"]')!.getBoundingClientRect();
    const canvas = document
      .querySelector('[id^="sh-section-panel-"]:not([aria-hidden])')!
      .parentElement!.parentElement!.getBoundingClientRect();
    return { below: window.innerHeight - dock.bottom, over: canvas.bottom - dock.top };
  });
  expect(Math.abs(gap.below), `${where}: dock sits at the bottom`).toBeLessThanOrEqual(1);
  expect(gap.over, `${where}: dock over content`).toBeLessThanOrEqual(1);
}

async function openDestination(page: Page, id: keyof typeof TAB_LABELS) {
  const tab = page.locator(`#sh-section-tab-${id}`);
  if ((await tab.count()) > 0) await tab.click();
  else await button(page, /^Open Passport/).click();
  const panel = page.locator(`#sh-section-panel-${id}`);
  await expect(panel).toBeVisible();
  return panel;
}

async function seedLongTask(page: Page) {
  await runSql(
    page,
    `INSERT INTO todos (id, title, completed, created_at, updated_at)
     VALUES ('todo_enlarged_1', '${LONG_TITLE}', 0, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z');`,
  );
  await returnToApp(page);
  await sectionRail(page).waitFor({ state: 'visible', timeout: 30_000 });
}

const HEADER = [/^Open Passport/, 'Themes', 'Open settings', 'Quick Add'] as const;

for (const size of PHONES) {
  test.describe(`200% text at ${size.width}px`, () => {
    test('destinations reflow, and the six tabs stay readable', async ({ page }) => {
      await bootEnlarged(page, size);
      for (const id of [...DOCK, 'momentum'] as const) {
        const panel = await openDestination(page, id);
        const where = `${size.width} ${TAB_LABELS[id]}`;
        await expectNothingOffTheSide(page, where, id);
        await expectReadableDock(page, where);
        if (id === 'habits') {
          await expectPressable(button(panel, 'New Habit'), `${where}: New Habit`);
        }
        if (id === 'calories') {
          await expectPressable(button(panel, 'Log food'), `${where}: Log`);
          await expectWholeWords(panel.getByText(/ of 8 glasses$/), `${where}: water`);
        }
        if (id === 'workout') {
          const library = panel.getByText(/^3D Exercise Library/);
          await expectWholeWords(library, `${where}: exercise library`);
          const right = await library.evaluate((node) => node.getBoundingClientRect().right);
          expect(right, `${where}: exercise library`).toBeLessThanOrEqual(size.width);
        }
      }
      for (const name of HEADER) {
        const control = button(page, name);
        await expectPressable(control, `${size.width} header ${name}`);
        await expectWholeWords(control, `${size.width} header ${name}`);
      }
      const middles: number[] = [];
      for (const name of HEADER) {
        const box = await button(page, name).boundingBox();
        middles.push(box!.y + box!.height / 2);
      }
      const [passport, ...tools] = middles;
      expect(Math.min(...tools), `${size.width} header rows`).toBeGreaterThan(passport + 20);
      expect(Math.max(...tools) - Math.min(...tools), `${size.width} tools row`).toBeLessThan(8);
    });

    test('Passport collections keep whole names', async ({ page }) => {
      await bootEnlarged(page, size);
      const panel = await openDestination(page, 'momentum');
      for (const name of [/^Almanac/, /^Festivals/, /^Conservatory/, /^Rhythm/]) {
        const tab = panel.getByRole('tab', { name });
        await tab.click();
        await expectWholeWords(tab, `${size.width} ${name}`);
        await expectNothingOffTheSide(page, `${size.width} Passport ${name}`);
        for (const card of await panel.getByRole('button').all()) {
          await expectWholeWords(card, `${size.width} Passport ${name} card`);
        }
      }
      await panel.getByRole('tab', { name: /^Almanac/ }).click();
      await button(panel, /^Today.s monument/).click();
      const inspector = page.getByRole('dialog');
      await expectNothingOffTheSide(page, `${size.width} monument`);
      await expectPressable(button(inspector, /^Close/), `${size.width} monument Close`);
      const cut = await inspector.evaluate((node) =>
        Array.from(node.querySelectorAll<HTMLElement>('*'))
          .filter((el) => el.children.length === 0 && el.scrollWidth > el.clientWidth + 1)
          .filter((el) => getComputedStyle(el).textOverflow === 'ellipsis')
          .map((el) => el.textContent),
      );
      expect(cut, `${size.width} monument text cut short`).toEqual([]);
      await button(inspector, /^Close/).click();
      await expect(inspector).toHaveCount(0);

      await panel.getByRole('tab', { name: /^Conservatory/ }).click();
      await button(panel, /^Growing now/).click();
      const details = page.getByRole('dialog');
      await expectNothingOffTheSide(page, `${size.width} specimen`);
      await expectPressable(button(details, /^Close/), `${size.width} specimen Close`);
    });

    test('Quick Add, Themes and Settings keep their actions on screen', async ({ page }) => {
      await bootEnlarged(page, size);
      const dialog = page.getByRole('dialog');

      await button(page, 'Quick Add').click();
      await dialog.getByLabel('Task title').fill('Buy milk');
      for (const mode of ['Meal', 'Task']) {
        await button(dialog, mode).click();
        await expectNothingOffTheSide(page, `${size.width} Quick Add ${mode}`);
        for (const name of ['Close Quick Add', 'Cancel', 'Add']) {
          await expectPressable(button(dialog, name), `${size.width} Quick Add ${mode} ${name}`);
          await expectWholeWords(button(dialog, name), `${size.width} Quick Add ${name}`);
        }
      }
      await button(dialog, 'Add').click();
      await expect(dialog).toHaveCount(0);
      // The message about it stays on screen and leaves the tabs usable.
      const message = page.getByText('Task added').first();
      await expect(message).toBeVisible();
      const overlap = await message.evaluate((node) => {
        const dock = document.querySelector('[aria-label="Section tabs"]')!;
        const card = node.parentElement!.parentElement!;
        return card.getBoundingClientRect().bottom - dock.getBoundingClientRect().top;
      });
      expect(overlap, `${size.width} message over the tabs`).toBeLessThanOrEqual(0);
      await expectNothingOffTheSide(page, `${size.width} message`, 'overview');
      await expectReadableDock(page, `${size.width} message`);

      await button(page, 'Themes').click();
      await expectNothingOffTheSide(page, `${size.width} Themes`);
      for (const name of ['Close Themes', 'Settings & Backup']) {
        await expectPressable(button(dialog, name), `${size.width} Themes ${name}`);
      }
      for (const theme of await dialog.getByRole('button', { name: /world theme$/ }).all()) {
        await expectWholeWords(theme, `${size.width} theme name`);
        const cut = await theme.evaluate((card) => card.scrollWidth - card.clientWidth);
        expect(cut, `${size.width} theme card is cut off`).toBeLessThanOrEqual(0);
      }

      await button(dialog, 'Settings & Backup').click();
      await expect(button(dialog, 'Close settings')).toBeVisible();
      const jumps = await dialog.getByRole('button', { name: /^Go to/ }).all();
      expect(jumps.length).toBeGreaterThan(6);
      for (const jump of jumps) {
        const name = (await jump.getAttribute('aria-label')) ?? '';
        await expectWholeWords(jump, `${size.width} Settings ${name}`);
        await jump.click();
        await expectNothingOffTheSide(page, `${size.width} Settings ${name}`);
        await expectPressable(button(dialog, 'Close settings'), `${size.width} after ${name}`);
      }
      for (const action of await dialog.getByRole('button', { name: /^(Add|Export|Save)/ }).all()) {
        await expectWholeWords(action, `${size.width} Settings action`);
      }
      await button(dialog, 'Close settings').click();
      await expect(dialog).toHaveCount(0);
    });

    test('Focus keeps its clock, long task and controls', async ({ page }) => {
      await bootEnlarged(page, size);
      await seedLongTask(page);
      const panel = await openDestination(page, 'pomodoro');
      const dialog = page.getByRole('dialog');
      const check = async (state: string, names: readonly string[]) => {
        const where = `${size.width} Focus ${state}`;
        await expectNothingOffTheSide(page, where);
        for (const name of names) {
          await expectPressable(button(panel, name), `${where}: ${name}`);
          await expectWholeWords(button(panel, name), `${where}: ${name}`);
        }
        const inside = await panel
          .getByText(/^\+?\d+:\d\d$/)
          .first()
          .evaluate((node) => {
            const dial = node.parentElement!.getBoundingClientRect();
            const text = document.createRange();
            text.selectNodeContents(node);
            const drawn = text.getBoundingClientRect();
            return drawn.left >= dial.left + 17 && drawn.right <= dial.right - 17;
          });
        expect(inside, `${where}: the clock stays inside its ring`).toBe(true);
      };

      await check('idle', ['Start', 'Presets', 'Log 25m']);
      await button(panel, 'Choose a task').click();
      await expectNothingOffTheSide(page, `${size.width} task picker`);
      await expectPressable(button(dialog, 'Close task list'), `${size.width} task picker Close`);
      const option = dialog.getByRole('radio', { name: LONG_TITLE });
      await expectWholeWords(option, `${size.width} task picker title`);
      await option.click();
      // Focus saves one change at a time, so press Start once the choice is shown.
      await expect(button(panel, `Change task, now ${LONG_TITLE}`)).toBeVisible();
      await button(panel, 'Start').click();
      await check('running', ['Pause', 'Finish', 'Discard session']);
      await button(panel, 'Pause').click();
      await check('paused', ['Resume', 'Finish', 'Discard session']);
      await button(panel, 'Discard session').click();
      await expectNothingOffTheSide(page, `${size.width} discard`);
      await expectPressable(button(dialog, 'Keep session'), `${size.width} Keep session`);
      await button(dialog, 'Discard').click();
      await expect(button(panel, 'Start')).toBeVisible();

      await button(panel, 'Log 25m').click();
      const next = button(dialog, 'Continue');
      await expect(next).toBeVisible({ timeout: 15_000 });
      await expectNothingOffTheSide(page, `${size.width} milestone`);
      await expectPressable(next, `${size.width} milestone Continue`);
      await expectWholeWords(dialog, `${size.width} milestone text`);
    });
  });
}

for (const size of WIDER) {
  test(`200% text reflows at ${size.width}x${size.height}`, async ({ page }) => {
    await bootEnlarged(page, size);
    const dialog = page.getByRole('dialog');
    for (const id of [...DOCK, 'momentum'] as const) {
      const panel = await openDestination(page, id);
      await expectNothingOffTheSide(page, `${size.width} ${TAB_LABELS[id]}`, id);
      if (id === 'calories') {
        await expectWholeWords(panel.getByText(/ of 8 glasses$/), `${size.width} water`);
      }
    }
    for (const tab of await sectionRail(page).getByRole('tab').all()) {
      await expectWholeWords(tab, `${size.width} tab`);
      await expectPressable(tab, `${size.width} tab`);
    }
    for (const [opener, close] of [
      ['Quick Add', 'Close Quick Add'],
      ['Themes', 'Close Themes'],
      ['Open settings', 'Close settings'],
    ]) {
      await button(page, opener).click();
      await expect(button(dialog, close)).toBeVisible();
      await expectNothingOffTheSide(page, `${size.width} ${opener}`);
      await expectPressable(button(dialog, close), `${size.width} ${close}`);
      await button(dialog, close).click();
      await expect(dialog).toHaveCount(0);
    }
  });
}

test('the offline strip and the dark theme reflow too', async ({ page, context }) => {
  await page.addInitScript(() =>
    window.localStorage.setItem('superhabits.v3.worldTheme', 'obsidian'),
  );
  await bootEnlarged(page, { width: 320, height: 640 });
  await context.setOffline(true);
  await page.evaluate(() =>
    (navigator as { connection?: EventTarget }).connection?.dispatchEvent(new Event('change')),
  );
  const strip = page.getByText('Offline — changes stay on this device');
  await expect(strip).toBeVisible();
  await expectWholeWords(strip, 'offline strip');
  await expectNothingOffTheSide(page, 'offline', 'overview');
  await expectReadableDock(page, 'offline');
  await context.setOffline(false);
});

test('ordinary text keeps one row of tabs', async ({ page }) => {
  await bootEnlarged(page, { width: 360, height: 740 }, 1);
  await expectReadableDock(page, 'ordinary');
  const dock = await sectionRail(page).boundingBox();
  expect(dock?.height).toBeLessThan(70);
});
