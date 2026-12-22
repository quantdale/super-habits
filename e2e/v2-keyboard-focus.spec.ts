import { type Locator } from '@playwright/test';
import { expect, test, type Page } from './fixtures';
import { sectionTab, TAB_LABELS } from './helpers/navigation';
import { queryRows } from './helpers/dbHarness';
import { switchSection } from './helpers/oracles';
import { seedFixture } from './helpers/seed';

/**
 * V2 keyboard-and-focus sweep.
 *
 * Three promises for a keyboard-only user, measured from the live DOM at
 * 390x844 in light (`atelier`) and dark (`obsidian`):
 *
 *  1. **Visible focus** — every control a Tab pass reaches paints a focus
 *     indicator (a non-`none`, >= 1px outline, or a real paint change against
 *     its unfocused baseline), and Tab never lands on a control the user
 *     cannot see (`aria-hidden`/`inert`/CSS-hidden ancestor, or a box parked
 *     outside the viewport).
 *  2. **Overlay contract** — V2 modal dialogs (`New Habit`, `Add to Your Day`,
 *     `Plate a Dish`, `Settings`) trap focus while open, close on Escape, and
 *     return focus to the control that opened them.
 *  3. **Key parity** — Enter and Space activate interactive controls (task
 *     completion checkbox, habit check-in, section rail tab, focus preset).
 */

const VIEWPORT = { width: 390, height: 844 } as const;

const SECTIONS = [
  'overview',
  'habits',
  'todos',
  'pomodoro',
  'workout',
  'calories',
  'momentum',
] as const;
type SectionKey = (typeof SECTIONS)[number];

async function focusAsKeyboardUser(page: Page, target: Locator): Promise<void> {
  await page.keyboard.press('Shift');
  await target.focus();
  await expect
    .poll(() => target.evaluate((element) => element.matches(':focus-visible')))
    .toBe(true);
}

async function setTheme(page: Page, theme: 'light' | 'dark'): Promise<void> {
  const world = theme === 'dark' ? 'obsidian' : 'atelier';
  await page.evaluate(
    ({ mode, worldTheme }) => {
      localStorage.setItem('superhabits.theme.mode', mode);
      localStorage.setItem('superhabits.v3.worldTheme', worldTheme);
    },
    { mode: theme, worldTheme: world },
  );
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
    .toBe(theme);
  await expect(sectionTab(page, TAB_LABELS.overview)).toBeVisible({ timeout: 40_000 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dbReady))
    .toBe('true');
}

async function prepare(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize(VIEWPORT);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await seedFixture(page, 'TYPICAL');
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(sectionTab(page, TAB_LABELS.overview)).toBeVisible({ timeout: 40_000 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dbReady))
    .toBe('true');
}

async function showSection(page: Page, section: SectionKey): Promise<void> {
  await switchSection(page, section);
}

type TabStop = {
  key: string;
  tag: string;
  role: string | null;
  name: string;
  outline: string;
  indicator: boolean;
  changed: boolean;
  hiddenBy: string | null;
  offscreen: boolean;
  clippedAway: boolean;
  box: [number, number, number, number];
};

type StopRead = { kind: 'none' } | { kind: 'body' } | ({ kind: 'control' } & TabStop);

function capturePaintBaseline(): number {
  const selector = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';
  const paintOf = (element: Element): string => {
    const style = getComputedStyle(element);
    return [
      style.outlineStyle,
      style.outlineWidth,
      style.outlineColor,
      style.boxShadow,
      style.borderTopWidth,
      style.borderTopColor,
      style.borderBottomColor,
      style.backgroundColor,
    ].join('|');
  };
  const baseline = new Map<Element, string>();
  for (const element of Array.from(document.querySelectorAll(selector))) {
    baseline.set(element, paintOf(element));
  }
  (
    window as Window & { __v2KeyboardPaintBaseline?: Map<Element, string> }
  ).__v2KeyboardPaintBaseline = baseline;
  return baseline.size;
}

function readActiveStop(): StopRead {
  const element = document.activeElement as HTMLElement | null;
  if (!element) return { kind: 'none' };
  if (element === document.body || element === document.documentElement) return { kind: 'body' };

  const style = getComputedStyle(element);
  const box = element.getBoundingClientRect();
  const outlineWidth = Number.parseFloat(style.outlineWidth) || 0;
  const paint = [
    style.outlineStyle,
    style.outlineWidth,
    style.outlineColor,
    style.boxShadow,
    style.borderTopWidth,
    style.borderTopColor,
    style.borderBottomColor,
    style.backgroundColor,
  ].join('|');
  const baseline = (
    window as Window & { __v2KeyboardPaintBaseline?: Map<Element, string> }
  ).__v2KeyboardPaintBaseline?.get(element);
  const changed = baseline !== undefined && baseline !== paint;

  const chain: HTMLElement[] = [];
  let current: HTMLElement | null = element;
  while (current && current !== document.body) {
    chain.push(current);
    current = current.parentElement;
  }
  let hiddenBy: string | null = null;
  for (const node of chain) {
    if (hiddenBy === null) {
      if (node.getAttribute('aria-hidden') === 'true') hiddenBy = 'aria-hidden';
      else if (node.hasAttribute('inert')) hiddenBy = 'inert';
      else {
        const nodeStyle = getComputedStyle(node);
        if (nodeStyle.display === 'none') hiddenBy = 'display:none';
        else if (nodeStyle.visibility === 'hidden') hiddenBy = 'visibility:hidden';
        else if (Number(nodeStyle.opacity) < 0.05) hiddenBy = `opacity:${nodeStyle.opacity}`;
      }
    }
  }

  const offscreen =
    box.left < -1 ||
    box.right > window.innerWidth + 1 ||
    box.top < -1 ||
    box.bottom > window.innerHeight + 1;
  let clip: DOMRect | null = null;
  for (const node of chain) {
    const nodeStyle = getComputedStyle(node);
    if (/hidden|clip/.test(nodeStyle.overflowX) || /hidden|clip/.test(nodeStyle.overflowY)) {
      clip = node.getBoundingClientRect();
      break;
    }
  }
  const clippedAway =
    offscreen &&
    clip !== null &&
    clip.left >= -1 &&
    clip.right <= window.innerWidth + 1 &&
    box.width > 0;

  const name = (
    element.getAttribute('aria-label') ??
    element.getAttribute('placeholder') ??
    (element.textContent ?? '').trim().replace(/\s+/g, ' ')
  ).slice(0, 64);

  return {
    kind: 'control',
    key: `${element.tagName}|${element.getAttribute('role') ?? ''}|${name}|${Math.round(
      box.left,
    )}|${Math.round(box.top)}`,
    tag: element.tagName,
    role: element.getAttribute('role'),
    name,
    outline: `${style.outlineStyle}/${style.outlineWidth}px`,
    indicator: (style.outlineStyle !== 'none' && outlineWidth >= 1) || changed,
    changed,
    hiddenBy,
    offscreen,
    clippedAway,
    box: [Math.round(box.left), Math.round(box.top), Math.round(box.width), Math.round(box.height)],
  };
}

async function walkTabStops(page: Page, maxPresses = 90): Promise<TabStop[]> {
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    document.body.focus();
  });
  await page.waitForTimeout(150);
  await page.keyboard.press('Shift');
  await page.evaluate(capturePaintBaseline);

  const stops: TabStop[] = [];
  const seen = new Set<string>();
  for (let press = 0; press < maxPresses; press += 1) {
    await page.keyboard.press('Tab');
    const stop = await page.evaluate(readActiveStop);
    if (stop.kind === 'body') continue;
    if (stop.kind === 'none') break;
    if (seen.has(stop.key)) break;
    seen.add(stop.key);
    stops.push(stop);
  }
  return stops;
}

const describeStops = (stops: TabStop[]): string[] =>
  stops.map((stop) => `"${stop.name}" (${stop.outline}, ${stop.box.join(',')})`);

/** 1a — visible focus indicator on every reachable control, light and dark. */
test('every Tab stop on the seven studios paints a visible focus indicator', async ({ page }) => {
  test.setTimeout(180_000);
  await prepare(page);

  for (const theme of ['light', 'dark'] as const) {
    await setTheme(page, theme);
    for (const section of SECTIONS) {
      await showSection(page, section);
      const stops = await walkTabStops(page);

      expect(stops.length, `${theme} ${section}: a Tab pass reaches real controls`).toBeGreaterThan(
        5,
      );
      expect(
        describeStops(stops.filter((stop) => !stop.indicator)),
        `${theme} ${section}: every Tab stop paints a visible focus indicator`,
      ).toEqual([]);
      expect(
        stops.filter((stop) => stop.changed).length,
        `${theme} ${section}: at least one control paints a changed focus ring`,
      ).toBeGreaterThan(0);
    }
  }
});

/** 1b — Tab never lands on a control hidden behind aria-hidden/inert/CSS. */
test('Tab never lands on an aria-hidden or inert control on the seven studios', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await prepare(page);

  for (const theme of ['light', 'dark'] as const) {
    await setTheme(page, theme);
    for (const section of SECTIONS) {
      await showSection(page, section);
      const stops = await walkTabStops(page);
      expect(
        stops
          .filter((stop) => stop.hiddenBy !== null)
          .map((stop) => `"${stop.name}" hidden by ${stop.hiddenBy}`),
        `${theme} ${section}: no Tab stop is inside a hidden subtree`,
      ).toEqual([]);
    }
  }
});

/** 1c — Tab never lands on an offscreen gesture-only control. */
test('Tab never lands on an offscreen gesture-only control', async ({ page }) => {
  test.setTimeout(180_000);
  await prepare(page);

  for (const theme of ['light', 'dark'] as const) {
    await setTheme(page, theme);
    for (const section of SECTIONS) {
      await showSection(page, section);
      const stops = await walkTabStops(page);
      expect(
        stops
          .filter((stop) => stop.offscreen)
          .map(
            (stop) =>
              `"${stop.name}" at ${stop.box.join(',')}${stop.clippedAway ? ' (clipped away)' : ''}`,
          ),
        `${theme} ${section}: no Tab stop sits outside the viewport`,
      ).toEqual([]);
    }
  }
});

type OverlayName = 'new-habit' | 'quick-add' | 'plate-dish' | 'settings';

const OVERLAYS: Record<
  OverlayName,
  { section: SectionKey; dialog: string; opener: string; scopePanel?: boolean }
> = {
  'new-habit': { section: 'habits', dialog: 'New Habit', opener: 'Add habit' },
  'quick-add': { section: 'overview', dialog: 'Add to Your Day', opener: 'Quick Add' },
  'plate-dish': {
    section: 'calories',
    dialog: 'Plate a Dish',
    opener: 'Plate Meal',
    scopePanel: true,
  },
  settings: { section: 'overview', dialog: 'Settings', opener: 'Open settings' },
};

function getOverlayOpener(page: Page, name: OverlayName): Locator {
  const spec = OVERLAYS[name];
  const root = spec.scopePanel ? page.locator(`#sh-section-panel-${spec.section}`) : page;
  return root.getByRole('button', { name: spec.opener, exact: true }).first();
}

async function openOverlay(page: Page, name: OverlayName): Promise<void> {
  const spec = OVERLAYS[name];
  await showSection(page, spec.section);
  await getOverlayOpener(page, name).click();
  const dialog = page.getByRole('dialog', { name: spec.dialog });
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
}

async function expectFocusTrapped(page: Page, dialogName: string): Promise<Set<string>> {
  const focusedInside = () =>
    page.evaluate((name) => {
      const dialogs = Array.from(document.querySelectorAll('[role="dialog"]'));
      const target = dialogs.find((node) => node.getAttribute('aria-label') === name);
      return target ? target.contains(document.activeElement) : false;
    }, dialogName);
  const focusedIdentity = () =>
    page.evaluate(() => {
      const active = document.activeElement as HTMLElement | null;
      if (!active) return 'none';
      return [
        active.tagName,
        active.getAttribute('role'),
        active.getAttribute('aria-label'),
        (active.textContent ?? '').trim().slice(0, 40),
      ]
        .filter(Boolean)
        .join('|');
    });

  await expect.poll(focusedInside, { timeout: 5_000 }).toBe(true);
  const stops = new Set<string>();
  const first = await focusedIdentity();
  if (first) stops.add(first);

  for (let step = 1; step <= 40; step += 1) {
    await page.keyboard.press('Tab');
    expect(await focusedInside(), `Tab ${step} stays inside the ${dialogName} overlay`).toBe(true);
    stops.add(await focusedIdentity());
  }
  for (let step = 1; step <= 12; step += 1) {
    await page.keyboard.press('Shift+Tab');
    expect(await focusedInside(), `Shift+Tab ${step} stays inside the ${dialogName} overlay`).toBe(
      true,
    );
    stops.add(await focusedIdentity());
  }
  expect(stops.size, `Tab visits several ${dialogName} controls`).toBeGreaterThan(2);
  return stops;
}

/** 2a — trap + Escape for V2 overlays, light and dark. */
test('V2 modal overlays trap focus while open and close on Escape', async ({ page }) => {
  test.setTimeout(180_000);
  await prepare(page);

  for (const theme of ['light', 'dark'] as const) {
    await setTheme(page, theme);
    for (const name of Object.keys(OVERLAYS) as OverlayName[]) {
      await openOverlay(page, name);
      await expectFocusTrapped(page, OVERLAYS[name].dialog);

      await page.keyboard.press('Escape');
      await expect(
        page.getByRole('dialog'),
        `${theme} ${name}: Escape closes the overlay`,
      ).toHaveCount(0);
    }
  }
});

/** 2b — dismissal returns focus to the control that opened the overlay. */
test('Contextual modal overlays return focus to their opener', async ({ page }) => {
  test.setTimeout(180_000);
  await prepare(page);

  const returning: OverlayName[] = ['new-habit', 'quick-add', 'plate-dish', 'settings'];
  for (const theme of ['light', 'dark'] as const) {
    await setTheme(page, theme);
    for (const name of returning) {
      await showSection(page, OVERLAYS[name].section);
      const opener = getOverlayOpener(page, name);
      await expect(opener).toBeVisible({ timeout: 20_000 });
      await openOverlay(page, name);
      await page.keyboard.press('Escape');
      await expect(
        page.getByRole('dialog'),
        `${theme} ${name}: Escape closes the overlay`,
      ).toHaveCount(0);
      await expect(
        getOverlayOpener(page, name),
        `${theme} ${name}: dismissal returns focus to "${OVERLAYS[name].opener}"`,
      ).toBeFocused({ timeout: 10_000 });
    }
  }
});

/** 3a — habit check-in and focus presets activate on Enter and Space. */
test('a habit check-in and focus preset buttons activate on Enter and Space', async ({ page }) => {
  test.setTimeout(120_000);
  await prepare(page);

  // Habits: RitualCheckButton (`role="button"`) toggles completion via Space and Undo via Enter.
  await showSection(page, 'habits');
  const habitsPanel = page.locator('#sh-section-panel-habits');
  const checkInBtn = habitsPanel
    .getByRole('button', { name: 'Check In Today', exact: true })
    .first();
  await expect(checkInBtn).toBeVisible({ timeout: 20_000 });
  await focusAsKeyboardUser(page, checkInBtn);
  await page.keyboard.press('Space');
  const undoBtn = habitsPanel.getByRole('button', { name: 'Undo check-in', exact: true }).first();
  await expect(undoBtn, 'Space checks the habit in like a click').toBeVisible({ timeout: 15_000 });
  await focusAsKeyboardUser(page, undoBtn);
  await page.keyboard.press('Enter');
  await expect(checkInBtn, 'Enter undoes the habit check-in like a click').toBeVisible({
    timeout: 15_000,
  });

  // Focus: the Presets disclosure and its buttons activate on both Space and Enter.
  await showSection(page, 'pomodoro');
  const focusPanel = page.locator('#sh-section-panel-pomodoro');
  const presets = focusPanel.getByRole('button', { name: 'Presets', exact: true });
  await focusAsKeyboardUser(page, presets);
  await page.keyboard.press('Enter');
  const reset5m = focusPanel.getByRole('button', { name: '5 min', exact: true });
  await expect(reset5m).toBeVisible({ timeout: 10_000 });
  await focusAsKeyboardUser(page, reset5m);
  await page.keyboard.press('Space');
  await expect(focusPanel.getByText('05:00', { exact: true })).toBeVisible({ timeout: 10_000 });

  const sprint15m = focusPanel.getByRole('button', { name: '15 min', exact: true });
  await focusAsKeyboardUser(page, sprint15m);
  await page.keyboard.press('Enter');
  await expect(focusPanel.getByText('15:00', { exact: true })).toBeVisible({ timeout: 10_000 });
});

/** 3b — section-rail tabs activate on Enter and Space. */
test('a section-rail tab activates on Enter and Space', async ({ page }) => {
  test.setTimeout(90_000);
  await prepare(page);

  const habitsTab = sectionTab(page, TAB_LABELS.habits);
  await focusAsKeyboardUser(page, habitsTab);
  await page.keyboard.press('Space');
  await expect(habitsTab, 'Space activates the rail tab like a click').toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.locator('#sh-section-panel-habits')).toBeVisible();

  const tasksTab = sectionTab(page, TAB_LABELS.todos);
  await focusAsKeyboardUser(page, tasksTab);
  await page.keyboard.press('Enter');
  await expect(tasksTab, 'Enter activates the rail tab like a click').toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.locator('#sh-section-panel-todos')).toBeVisible();
});

/** 3c — Enter and Space complete tasks from their V2 completion checkboxes. */
test('Enter and Space complete a to-do from its completion checkbox', async ({ page }) => {
  test.setTimeout(120_000);
  await prepare(page);
  await showSection(page, 'todos');

  const panel = page.locator('#sh-section-panel-todos');
  const cases = [
    { key: 'Enter', title: 'Task 4' },
    { key: 'Space', title: 'Task 5' },
  ] as const;

  for (const { key, title } of cases) {
    const pending = panel.getByRole('checkbox', {
      name: `Complete ${title}`,
      exact: true,
    });
    await expect(pending, `${title} starts pending before ${key}`).toHaveCount(1, {
      timeout: 20_000,
    });
    await focusAsKeyboardUser(page, pending);
    await page.keyboard.press(key);
    await expect(
      page.getByRole('dialog'),
      `${key} on the completion checkbox never opens another surface`,
    ).toHaveCount(0);
    await expect(
      pending,
      `${key} completes ${title} and removes it from the pending list`,
    ).toHaveCount(0, { timeout: 15_000 });
  }

  // Switch to Completed filter chip and verify both flipped to `Reopen …`.
  const completedChip = panel.getByRole('button', { name: /^Completed/i }).first();
  await completedChip.click();
  for (const { key, title } of cases) {
    const completed = panel.getByRole('checkbox', {
      name: `Reopen ${title}`,
      exact: true,
    });
    await expect(completed, `${key} completed ${title} into Completed history`).toHaveCount(1, {
      timeout: 15_000,
    });
    await expect(completed).toHaveAttribute('aria-checked', 'true');
  }

  const rows = await queryRows(
    page,
    `SELECT title, completed FROM todos WHERE deleted_at IS NULL AND title IN ('Task 4', 'Task 5') ORDER BY title ASC`,
  );
  expect(rows, 'both keys persisted the completion a click would write').toEqual([
    { title: 'Task 4', completed: 1 },
    { title: 'Task 5', completed: 1 },
  ]);
});
