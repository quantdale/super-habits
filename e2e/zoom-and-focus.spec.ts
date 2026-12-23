import type { Locator } from '@playwright/test';
import { test, expect, type Page } from './fixtures';
import { APP_BASE_URL, returnToApp, runSql } from './helpers/dbHarness';
import { sectionRail, TAB_LABELS, waitForDb } from './helpers/navigation';
import { enlargeText } from './helpers/textScale';

/**
 * Page zoom, long names, minimum font size and keyboard focus. At 400% zoom a 1280x1024 window is
 * 320x256, and a laptop's is about 320x180.
 */

const LONG_HABIT =
  'Practise accessibility conversations with the whole neighbourhood association every evening';

async function boot(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await sectionRail(page).waitFor({ state: 'visible', timeout: 30_000 });
  await waitForDb(page, 30_000);
}

const button = (scope: Page | Locator, name: string | RegExp) =>
  scope.getByRole('button', { name, exact: typeof name === 'string' }).first();

async function openStudio(page: Page, id: keyof typeof TAB_LABELS) {
  await page.locator(`#sh-section-tab-${id}`).click();
  const panel = page.locator(`#sh-section-panel-${id}`);
  await expect(panel).toBeVisible();
  return panel;
}

/** Scrolls to a control and checks that its middle answers a press. */
async function expectReachable(target: Locator, where: string) {
  await target.scrollIntoViewIfNeeded();
  const answers = await target.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return !!hit && node.contains(hit);
  });
  expect(answers, `${where} can be pressed`).toBe(true);
}

/** Words that are drawn on more than one line. */
const splitWords = (scope: Locator) =>
  scope.evaluate((root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const split: string[] = [];
    while (walker.nextNode()) {
      const text = walker.currentNode as Text;
      for (const match of text.data.matchAll(/[\p{L}\p{N}]+/gu)) {
        const range = document.createRange();
        range.setStart(text, match.index);
        range.setEnd(text, match.index + match[0].length);
        const rects = Array.from(range.getClientRects()).filter((rect) => rect.width > 0.5);
        if (new Set(rects.map((rect) => Math.round(rect.top))).size > 1) split.push(match[0]);
      }
    }
    return split;
  });

test('adding a font leaves the rules of fonts that are still loading alone', async ({ page }) => {
  // Firefox never finishes loading a font whose rule is parsed again, which left icons empty.
  await page.addInitScript(() => {
    const load = document.fonts.load.bind(document.fonts);
    document.fonts.load = (font, text) => {
      const style = document.getElementById('expo-generated-fonts') as HTMLStyleElement | null;
      const first = style?.sheet?.cssRules[0];
      if (first && !('firstFontRule' in window)) Object.assign(window, { firstFontRule: first });
      return load(font, text);
    };
  });
  await boot(page, { width: 390, height: 844 });
  const rules = await page.evaluate(() => {
    const style = document.getElementById('expo-generated-fonts') as HTMLStyleElement;
    const { firstFontRule } = window as unknown as { firstFontRule: CSSRule };
    return {
      first: firstFontRule.cssText.includes('ionicons'),
      kept: style.sheet!.cssRules[0] === firstFontRule,
      fonts: style.sheet!.cssRules.length,
    };
  });
  expect(rules).toEqual({ first: true, kept: true, fonts: 6 });
});

for (const size of [
  { width: 320, height: 256 },
  { width: 320, height: 180 },
]) {
  const at = `${size.width}x${size.height}`;
  test(`400% zoom leaves the studio most of a ${at} window`, async ({ page }) => {
    await boot(page, size);
    const rail = sectionRail(page);
    for (const id of ['overview', 'habits', 'todos', 'pomodoro', 'calories'] as const) {
      const panel = await openStudio(page, id);
      // A studio opens at its top, under the header.
      await expect(button(page, 'Open settings')).toBeInViewport();
      const lowest = panel.locator('xpath=.//*[self::div or self::button][last()]').last();
      await lowest.scrollIntoViewIfNeeded();
      const dock = (await rail.boundingBox())!;
      const free = await page.evaluate((bottom) => {
        // Height of the window that shows the studio once it is scrolled.
        const shown = document
          .querySelector('[id^="sh-section-panel-"]:not([aria-hidden])')!
          .parentElement!.getBoundingClientRect();
        return Math.min(bottom, shown.bottom) - Math.max(0, shown.top);
      }, dock.y);
      expect(free, `${at} ${id}: height left for the studio`).toBeGreaterThan(size.height * 0.6);
      expect(dock.y + dock.height, `${at} ${id}: tabs stay on screen`).toBeLessThanOrEqual(
        size.height + 1,
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(size.width);
    }
    for (const tab of await rail.getByRole('tab').all()) {
      const box = (await tab.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      await expectReachable(tab, `${at} tab`);
    }
    for (const [id, opener, close] of [
      ['habits', 'New Habit', 'Close new habit modal'],
      ['calories', 'Log food', 'Close Log food'],
    ] as const) {
      const panel = await openStudio(page, id);
      await expectReachable(button(panel, opener), `${at} ${opener}`);
      await button(panel, opener).click();
      await expectReachable(button(page.getByRole('dialog'), close), `${at} ${close}`);
      await button(page.getByRole('dialog'), close).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
  });
}

test('a phone keyboard does not rearrange the page, and zooming keeps a draft', async ({
  page,
}) => {
  await boot(page, { width: 390, height: 664 });
  const panel = await openStudio(page, 'todos');
  const input = panel.getByPlaceholder('Add a task...');
  await input.click();
  await input.fill('Buy milk');
  const before = await input.boundingBox();
  const label = sectionRail(page).getByText('Tasks', { exact: true });

  // Some browsers shrink the page to make room for the keyboard.
  await page.setViewportSize({ width: 390, height: 300 });
  await expect(label).toBeVisible();
  await expect(input).toBeFocused();
  expect(await input.boundingBox()).toEqual(before);
  await page.setViewportSize({ width: 390, height: 664 });
  await expect(label).toBeVisible();

  await page.setViewportSize({ width: 320, height: 256 });
  await expect(label).toHaveCount(0);
  await expect(input).toHaveValue('Buy milk');
  await expect(input).toBeFocused();
});

for (const { width, height, scale } of [
  { width: 360, height: 740, scale: 2 },
  { width: 390, height: 664, scale: 2 },
  { width: 320, height: 640, scale: 2 },
  { width: 320, height: 256, scale: 1 },
]) {
  test(`a long habit name leaves its actions at ${width}x${height}, text ${scale * 100}%`, async ({
    page,
  }) => {
    if (scale !== 1) await enlargeText(page, scale);
    await boot(page, { width, height });
    await runSql(
      page,
      `INSERT INTO habits (id, name, target_per_day, created_at, updated_at)
       VALUES ('habit_long_name', '${LONG_HABIT}', 3, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z');`,
    );
    await returnToApp(page);
    await sectionRail(page).waitFor({ state: 'visible', timeout: 30_000 });
    const panel = await openStudio(page, 'habits');
    await button(panel, new RegExp(`^Open ${LONG_HABIT}`)).click();
    const dialog = page.getByRole('dialog');
    for (const name of ['Close habit details', 'Check in +1', 'Remove', 'Edit']) {
      await expectReachable(button(dialog, name), name);
    }
    // The whole name can be scrolled past, from its first word to its last.
    const title = dialog.getByRole('heading', { name: LONG_HABIT });
    for (const edge of ['start', 'end'] as const) {
      const shown = await title.evaluate((node, block) => {
        node.scrollIntoView({ block });
        const rect = node.getBoundingClientRect();
        const y = block === 'start' ? rect.top + 8 : rect.bottom - 8;
        return node.contains(document.elementFromPoint(rect.x + 8, y));
      }, edge);
      expect(shown, `${edge} of the name`).toBe(true);
    }
  });
}

test('Enter saves a task and stays in the field for the next one', async ({ page }) => {
  await boot(page, { width: 1280, height: 800 });
  for (const [id, find] of [
    ['overview', (panel: Locator) => panel.getByLabel('Add a task for today')],
    ['todos', (panel: Locator) => panel.getByPlaceholder('Add a task...')],
  ] as const) {
    const panel = await openStudio(page, id);
    const input = find(panel);
    await input.click();
    // Typed without waiting, as someone listing tasks would.
    await page.keyboard.type(`${id} one`);
    await page.keyboard.press('Enter');
    await page.keyboard.type(`${id} two`);
    await page.keyboard.press('Enter');
    for (const name of [`${id} one`, `${id} two`]) {
      await expect(panel.getByRole('checkbox', { name: `Complete ${name}` })).toBeVisible();
    }
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('');

    await page.keyboard.type(`${id} three`);
    await button(panel, 'Add').click();
    await expect(panel.getByRole('checkbox', { name: `Complete ${id} three` })).toBeVisible();
    await expect(input).toBeFocused();
  }
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('tapping Add does not reopen the keyboard', async ({ page }) => {
    await boot(page, { width: 390, height: 844 });
    for (const [id, find] of [
      ['overview', (panel: Locator) => panel.getByLabel('Add a task for today')],
      ['todos', (panel: Locator) => panel.getByPlaceholder('Add a task...')],
    ] as const) {
      const panel = await openStudio(page, id);
      const input = find(panel);
      await input.fill(`${id} tapped`);
      await input.blur();
      await button(panel, 'Add').tap();
      await expect(panel.getByRole('checkbox', { name: `Complete ${id} tapped` })).toBeVisible();
      await expect(input).not.toBeFocused();
    }
  });
});

test('an invalid Quick Add amount returns to the field and marks it', async ({ page }) => {
  await boot(page, { width: 1280, height: 800 });
  await button(page, 'Quick Add').click();
  const dialog = page.getByRole('dialog');
  await button(dialog, 'Meal').click();
  await dialog.getByLabel('Meal name').fill('Soup');
  const calories = dialog.getByLabel('Calories (kcal)');
  await calories.fill('0');
  for (const submit of [() => calories.press('Enter'), () => button(dialog, 'Add').click()]) {
    await submit();
    await expect(dialog.getByRole('alert')).toBeVisible();
    await expect(calories).toBeFocused();
    await expect(calories).toHaveAttribute('aria-invalid', 'true');
    await expect(calories).toHaveAccessibleDescription(/valid calorie amount/);
  }
  await calories.fill('200');
  await expect(calories).not.toHaveAttribute('aria-invalid', 'true');
});

test('discarding a focus session moves focus to Start', async ({ page }) => {
  await boot(page, { width: 1280, height: 800 });
  const panel = await openStudio(page, 'pomodoro');
  await button(panel, 'Start').click();
  await button(panel, 'Discard session').click();
  await button(page.getByRole('dialog'), 'Discard').click();
  await expect(button(panel, 'Start')).toBeFocused();
});

test('Passport names stay whole at 320px', async ({ page }) => {
  await boot(page, { width: 320, height: 640 });
  await button(page, /^Open Passport/).click();
  const panel = page.locator('#sh-section-panel-momentum');
  for (const name of [/^Almanac/, /^Festivals/, /^Conservatory/, /^Rhythm/]) {
    await panel.getByRole('tab', { name }).click();
    expect(await splitWords(panel), String(name)).toEqual([]);
  }
});

test('the tabs make room for a browser minimum font size', async ({ playwright }) => {
  const browser = await playwright.chromium.launch({
    args: ['--blink-settings=minimumFontSize=18'],
  });
  try {
    const page = await browser.newPage({ baseURL: APP_BASE_URL });
    await boot(page, { width: 390, height: 844 });
    const text = sectionRail(page).getByText('Workout', { exact: true });
    // The switch works only if a 12px label is really drawn larger.
    expect((await text.boundingBox())!.height).toBeGreaterThan(18);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    const labels = [];
    for (const id of ['overview', 'habits', 'todos', 'pomodoro', 'workout', 'calories'] as const) {
      const label = sectionRail(page).getByText(TAB_LABELS[id], { exact: true });
      labels.push((await label.boundingBox())!);
    }
    for (const [index, a] of labels.entries()) {
      for (const b of labels.slice(index + 1)) {
        const sameRow = Math.abs(a.y - b.y) < 5;
        expect(sameRow && a.x + a.width > b.x && b.x + b.width > a.x).toBe(false);
      }
    }
  } finally {
    await browser.close();
  }
});

test('Settings buttons without a face are readable in Crimson Red', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('superhabits.theme.mode', 'dark');
    localStorage.setItem(
      'superhabits.theme.slots.v2',
      JSON.stringify({ lightThemeId: 'light', darkThemeId: 'crimson-red' }),
    );
  });
  await boot(page, { width: 390, height: 844 });
  await button(page, 'Open settings').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme-id', 'crimson-red');
  for (const label of ['Ask the browser to keep it', 'Copy diagnostics']) {
    const ratio = await button(page.getByRole('dialog'), label).evaluate((node) => {
      const rgb = (color: string) => color.match(/[\d.]+/g)!.map(Number);
      const luminance = (color: string) =>
        rgb(color)
          .slice(0, 3)
          .map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
          .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
      let behind: Element | null = node;
      while (behind && (rgb(getComputedStyle(behind).backgroundColor)[3] ?? 1) === 0) {
        behind = behind.parentElement;
      }
      const text = Array.from(node.querySelectorAll('*')).at(-1)!;
      const ink = luminance(getComputedStyle(text).color);
      const face = luminance(getComputedStyle(behind!).backgroundColor);
      return (Math.max(ink, face) + 0.05) / (Math.min(ink, face) + 0.05);
    });
    expect(ratio, label).toBeGreaterThanOrEqual(4.5);
  }
});
