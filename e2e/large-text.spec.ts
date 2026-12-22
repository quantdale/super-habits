import path from 'node:path';
import { expect, test, type Page } from './fixtures';
import { ensureDbContext, returnToApp, runSql } from './helpers/dbHarness';
import { goToTab } from './helpers/navigation';
import { switchSection } from './helpers/oracles';

/**
 * Text at 200% (WCAG 1.4.4): the page grows downwards. Words stay whole, nothing needs sideways
 * scrolling, and no action is lost. React Native Web has no font scale of its own, so the text
 * is doubled the way a browser's text-only zoom does it.
 */
const AT = '2026-01-01T00:00:00Z';
const HABITS = [
  'Morning meditation and breathing',
  'Strengthening exercises',
  'Drink water',
  'Read a chapter',
];
const TASKS = [
  'Review the accessibility documentation with the infrastructure team',
  'Book the train',
];
/** Optional folder for screenshots of every state. */
const SHOTS = process.env.LARGE_TEXT_SHOTS;

async function doubleText(page: Page) {
  await page.evaluate(() => {
    const doubled = new WeakSet<Element>();
    const apply = () => {
      const texts = Array.from(document.body.querySelectorAll<HTMLElement>('*')).filter(
        (el) =>
          !doubled.has(el) &&
          (/^(INPUT|TEXTAREA)$/.test(el.tagName) ||
            Array.from(el.childNodes).some(
              (node) => node.nodeType === 3 && node.nodeValue?.trim(),
            )),
      );
      const sizes = texts.map((el) => {
        const style = getComputedStyle(el);
        return [parseFloat(style.fontSize), parseFloat(style.lineHeight)];
      });
      texts.forEach((el, index) => {
        doubled.add(el);
        // Icons are glyphs, not text.
        if (/ionicons/i.test(getComputedStyle(el).fontFamily)) return;
        const [font, line] = sizes[index];
        el.style.setProperty('font-size', `${font * 2}px`, 'important');
        if (line) el.style.setProperty('line-height', `${line * 2}px`, 'important');
      });
    };
    apply();
    new MutationObserver(apply).observe(document.body, { childList: true, subtree: true });
  });
}

/** Words split across lines, sideways overflow, and controls cut off or covering each other. */
const problems = (page: Page, root: string) =>
  page.locator(root).evaluate((panel) => {
    const found: string[] = [];
    const walker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.nodeValue ?? '';
      const parent = node.parentElement!;
      const clip = parent.getBoundingClientRect();
      // Names of several lines are never cut; one-line notes may end in an ellipsis.
      const lines = Number(getComputedStyle(parent).webkitLineClamp);
      if (lines > 1 && parent.scrollHeight > parent.clientHeight + 2) {
        found.push(`cut short: ${text}`);
      }
      // A word may also break at a soft hyphen written into it, which draws a hyphen.
      for (const match of text.matchAll(/[\p{L}\p{N}’']+/gu)) {
        const boxes = Array.from(match[0], (_, n) => {
          const range = document.createRange();
          range.setStart(node, match.index + n);
          range.setEnd(node, match.index + n + 1);
          // After a soft hyphen the first box is the hyphen's own.
          return Array.from(range.getClientRects()).pop();
        }).filter((box): box is DOMRect => !!box && box.width > 0);
        if (!boxes.length) continue;
        const tops = new Set(boxes.map((box) => Math.round(box.top)));
        if (tops.size > 1) found.push(`split word: ${match[0]}`);
        // A single line that ends in an ellipsis is cut by its own box, not by the screen.
        const ellipsis = getComputedStyle(parent).textOverflow === 'ellipsis';
        const right = ellipsis ? clip.right : Math.max(...boxes.map((box) => box.right));
        if (right > innerWidth + 1 || boxes.some((box) => box.left < -1)) {
          found.push(`off screen: ${match[0]}`);
        }
      }
    }
    // The studio's own scroller. The bars around it belong to the shell.
    let canvas = panel.parentElement ?? panel;
    while (canvas.parentElement && !/auto|scroll/.test(getComputedStyle(canvas).overflowY)) {
      canvas = canvas.parentElement;
    }
    for (const el of [panel, canvas]) {
      if (el.scrollWidth > el.clientWidth + 1) {
        found.push(`sideways scroll: ${el.scrollWidth - el.clientWidth}px`);
      }
    }
    const controls = Array.from(
      panel.querySelectorAll<HTMLElement>('[role="button"], [role="checkbox"], button'),
    ).filter((el) => el.getBoundingClientRect().width > 0);
    const name = (el: HTMLElement) => el.getAttribute('aria-label') ?? el.innerText;
    controls.forEach((el, index) => {
      const a = el.getBoundingClientRect();
      if (a.left < -1 || a.right > innerWidth + 1) found.push(`control off screen: ${name(el)}`);
      for (const other of controls.slice(index + 1)) {
        if (el.contains(other) || other.contains(el)) continue;
        const b = other.getBoundingClientRect();
        const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (x > 2 && y > 2 && !/All |more /.test(name(el) + name(other))) {
          found.push(`controls overlap: ${name(el)} / ${name(other)}`);
        }
      }
    });
    return Array.from(new Set(found));
  });

const SIZES = [
  [320, 640],
  [360, 740],
  [390, 844],
  [430, 932],
  [768, 1024],
  [979, 720],
  [980, 720],
  [1366, 640],
] as const;

for (const theme of ['atelier', 'obsidian'] as const) {
  test(`words stay whole at 200% text in ${theme}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.addInitScript(
      (id) => window.localStorage.setItem('superhabits.v3.worldTheme', id),
      theme,
    );
    // The longest greeting.
    await page.clock.setFixedTime(new Date('2026-08-12T14:00:00'));
    await goToTab(page, 'overview');
    await ensureDbContext(page);
    await runSql(
      page,
      `INSERT INTO habits (id,name,target_per_day,category,icon,color,created_at,updated_at) VALUES
         ${HABITS.map((name, n) => `('habit_big_${n}','${name}',${n % 2 ? 3 : 1},'anytime','spa','#10B981','${AT}','${AT}')`).join(',')};
       INSERT INTO habit_completions (id,habit_id,date_key,count,created_at,updated_at)
         VALUES ('hcmp_big','habit_big_1','2026-08-12',1,'${AT}','${AT}');
       INSERT INTO todos (id,title,completed,priority,due_date,sort_order,created_at,updated_at) VALUES
         ${TASKS.map((name, n) => `('todo_big_${n}','${name}',0,'${n ? 'normal' : 'urgent'}','2026-08-10',${n},'${AT}','${AT}')`).join(',')};`,
    );
    await returnToApp(page);
    await switchSection(page, 'overview');
    await doubleText(page);

    const report: Record<string, string[]> = {};
    const check = async (state: string, root: string) => {
      await page.waitForTimeout(150);
      const found = await problems(page, root);
      if (found.length) report[state] = found;
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${theme}-${state}.png`) });
    };
    for (const tab of ['overview', 'habits', 'todos'] as const) {
      await switchSection(page, tab);
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        await check(`${width}-${tab}`, `#sh-section-panel-${tab}`);
      }
    }
    // The plant's own sheet.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: /^Conservatory: / }).click();
    const sheet = page.getByRole('dialog', { name: 'Conservatory' });
    await expect(sheet).toBeVisible();
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await check(`${width}-conservatory`, '[role="dialog"]');
    }
    await sheet.getByRole('button', { name: 'Close conservatory' }).click();

    // The longest Focus label.
    await switchSection(page, 'overview');
    await page.getByRole('button', { name: /^Start \d+m Focus$/ }).click();
    await switchSection(page, 'overview');
    await expect(page.getByRole('button', { name: 'Open Focus, session running' })).toBeVisible();
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await check(`${width}-running`, '#sh-section-panel-overview');
    }
    expect(report).toEqual({});
  });
}

test('at ordinary size a long link keeps its controls beside it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await goToTab(page, 'overview');
  await ensureDbContext(page);
  const link = `https://example.com/${'long-path-without-spaces'.repeat(3)}`;
  await runSql(
    page,
    `INSERT INTO habits (id,name,target_per_day,category,icon,color,created_at,updated_at)
       VALUES ('habit_link','${link}',1,'anytime','spa','#10B981','${AT}','${AT}');
     INSERT INTO todos (id,title,completed,priority,sort_order,created_at,updated_at)
       VALUES ('todo_link','${link}',0,'normal',1,'${AT}','${AT}');`,
  );
  await returnToApp(page);
  for (const [tab, name] of [
    ['overview', `Check in: ${link}`],
    ['overview', `Complete ${link}`],
    ['habits', `Check in: ${link}`],
    ['todos', `Complete ${link}`],
    ['todos', `Actions for ${link}`],
  ] as const) {
    await switchSection(page, tab);
    const panel = page.locator(`#sh-section-panel-${tab}`);
    const row = panel.locator(`#row-${name.startsWith('Check') ? 'habit' : 'todo'}_link`);
    const text = (await row.getByText(link, { exact: true }).boundingBox())!;
    const control = (await row.locator(`[aria-label="${name}"]`).boundingBox())!;
    expect(control.y, name).toBeLessThan(text.y + text.height);
    expect(control.y + control.height, name).toBeGreaterThan(text.y);
  }
});
