import { expect, test, type Page } from './fixtures';
import { sectionTab, TAB_LABELS } from './helpers/navigation';
import { switchSection } from './helpers/oracles';
import { seedFixture } from './helpers/seed';
import { clearDatabase } from './helpers/db';
import { openSettingsScreen } from './helpers/commandObservation';

/**
 * V2 Living Sanctuary responsive sweep — four promises measured on every live
 * surface (`overview`, `habits`, `todos`, `pomodoro`, `workout`, `calories`,
 * `momentum`, plus `Settings` and `Quick Add` overlays):
 *
 *  1. **No horizontal overflow** at 360 / 375 / 390 / 768 / 1280 in light
 *     (`atelier`) and dark (`obsidian`).
 *  2. **Effective touch targets >= 44x44 CSS px** at phone widths (360/375/390)
 *     with zero per-surface allowlists and zero `hitSlop` inflation.
 *  3. **Wide layout** — `< 980px` renders the floating bottom dock; `>= 980px`
 *     renders the 262px sculpted left rail and caps/centres the studio column
 *     (`maxWidth: 1180`) in the remaining field.
 *  4. **Reduced motion** — with `prefers-reduced-motion: reduce`, no animation
 *     runs or declares CSS `@keyframes`, and JS-driven `Animated` panel
 *     switches never translate or ramp opacity past 120ms.
 */

const PHONE_WIDTHS = [360, 375, 390] as const;
const ALL_WIDTHS = [360, 375, 390, 768, 1280] as const;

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

const INTERACTIVE_SELECTOR = [
  '[role="button"]',
  '[role="tab"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="combobox"]',
  'a[href]',
  'button',
  'input',
  'textarea',
  'select',
].join(',');

type Target = { name: string; width: number; height: number };

type Measurement = {
  pageOverflow: number;
  horizontalEscapes: string[];
  unfittedScrollers: string[];
  undersizedTargets: Target[];
};

async function measure(page: Page, scopeSelector: string): Promise<Measurement> {
  return page.evaluate(
    ({ interactiveSelector, scopeSelector: scope }) => {
      const isRendered = (node: HTMLElement): boolean => {
        let current: HTMLElement | null = node;
        while (current && current !== document.body) {
          if (current.getAttribute('aria-hidden') === 'true') return false;
          if (current.hasAttribute('inert')) return false;
          const style = getComputedStyle(current);
          if (style.display === 'none' || style.visibility === 'hidden') return false;
          if (Number.parseFloat(style.opacity) < 0.05) return false;
          current = current.parentElement;
        }
        return true;
      };

      const clippingBox = (node: HTMLElement): DOMRect | null => {
        let current = node.parentElement;
        while (current && current !== document.body) {
          const style = getComputedStyle(current);
          if (/hidden|clip/.test(style.overflowX) || /hidden|clip/.test(style.overflowY)) {
            return current.getBoundingClientRect();
          }
          current = current.parentElement;
        }
        return null;
      };

      const outsideViewport = (box: { left: number; right: number }): boolean =>
        box.left < -1 || box.right > window.innerWidth + 1;

      const root = document.querySelector(scope);
      if (!root) throw new Error(`v2-responsive-sweep: measurement scope not found: ${scope}`);
      const undersizedTargets: Target[] = [];
      const horizontalEscapes: string[] = [];

      for (const candidate of Array.from(root.querySelectorAll(interactiveSelector))) {
        const node = candidate as HTMLElement;
        if (!isRendered(node)) continue;
        const box = node.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) continue;
        const name = (
          node.getAttribute('aria-label')?.trim() ||
          node.getAttribute('placeholder')?.trim() ||
          (node.textContent ?? '').trim().replace(/\s+/g, ' ') ||
          node.tagName.toLowerCase()
        ).slice(0, 80);

        const clip = clippingBox(node);
        if (outsideViewport(box) && !(clip && !outsideViewport(clip))) {
          horizontalEscapes.push(`${name} @${Math.round(box.left)}-${Math.round(box.right)}`);
        }

        const width = Math.round(box.width * 10) / 10;
        const height = Math.round(box.height * 10) / 10;
        if (width < 43.5 || height < 43.5) undersizedTargets.push({ name, width, height });
      }

      const unfittedScrollers: string[] = [];
      for (const element of Array.from(root.querySelectorAll<HTMLElement>('*'))) {
        if (!isRendered(element)) continue;
        const style = getComputedStyle(element);
        if (!/auto|scroll/.test(style.overflowX)) continue;
        const box = element.getBoundingClientRect();
        if (box.width === 0) continue;
        const bounds = `${element.tagName}:${Math.round(box.left)}-${Math.round(box.right)}`;
        if (outsideViewport(box)) {
          unfittedScrollers.push(bounds);
          continue;
        }
        const clip = clippingBox(element);
        if (clip && (box.left < clip.left - 1 || box.right > clip.right + 1)) {
          unfittedScrollers.push(
            `${bounds} clipped-by:${Math.round(clip.left)}-${Math.round(clip.right)}`,
          );
        }
      }

      const scrolling = document.scrollingElement;
      const pageOverflow = scrolling ? scrolling.scrollWidth - scrolling.clientWidth : 0;

      return {
        pageOverflow,
        horizontalEscapes: horizontalEscapes.slice(0, 8),
        unfittedScrollers: unfittedScrollers.slice(0, 8),
        undersizedTargets: undersizedTargets.slice(0, 200),
      };
    },
    {
      interactiveSelector: INTERACTIVE_SELECTOR,
      scopeSelector,
    },
  );
}

async function waitForSettledGeometry(
  page: Page,
  scopeSelector: string,
  { requireActive = false }: { requireActive?: boolean } = {},
): Promise<void> {
  let previous: string | null = null;
  await expect
    .poll(
      async () => {
        const signature = await page.evaluate(
          ({ scope, active }) => {
            const root = document.querySelector(scope);
            if (!root) return 'absent';
            if (active && root.getAttribute('aria-hidden') === 'true') return 'inactive';
            const box = root.getBoundingClientRect();
            if (box.width === 0 || box.height === 0) return `collapsed:${scope}`;
            return [box.x, box.y, box.width, box.height]
              .map((value) => Math.round(value))
              .join(':');
          },
          { scope: scopeSelector, active: requireActive },
        );
        if (signature === 'absent') {
          previous = null;
          return false;
        }
        if (signature === 'inactive' || signature.startsWith('collapsed:')) {
          previous = null;
          return false;
        }
        const stable = signature === previous;
        previous = signature;
        return stable;
      },
      {
        timeout: 20_000,
        intervals: [80, 120, 160],
        message: `"${scopeSelector}" must exist, be active, be laid out, and hold still`,
      },
    )
    .toBe(true);
}

const panelScope = (section: string) => `#sh-section-panel-${section}`;

type MotionSample = { t: number; opacity: number; transform: string };

async function sampleMotion(
  page: Page,
  elementId: string,
  action: () => Promise<void>,
  windowMs = 700,
): Promise<MotionSample[]> {
  await page.evaluate((id) => {
    const host = window as unknown as {
      __v2MotionProbe?: { stop: () => void; read: () => MotionSample[] };
    };
    const samples: MotionSample[] = [];
    const started = performance.now();
    let running = true;
    const tick = () => {
      if (!running) return;
      // V2 swaps nativeID onto the live Animated.View (while inactive tabs
      // render a display:none stub); sample once the panel is displayed.
      const node = document.getElementById(id);
      if (node) {
        const style = getComputedStyle(node);
        if (style.display !== 'none') {
          samples.push({
            t: Math.round(performance.now() - started),
            opacity: Number.parseFloat(style.opacity),
            transform: style.transform,
          });
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    host.__v2MotionProbe = {
      stop: () => {
        running = false;
      },
      read: () => samples,
    };
  }, elementId);

  await action();
  await page.waitForTimeout(windowMs);
  const samples = await page.evaluate(() => {
    const host = window as unknown as {
      __v2MotionProbe?: { stop: () => void; read: () => MotionSample[] };
    };
    host.__v2MotionProbe?.stop();
    return host.__v2MotionProbe?.read() ?? [];
  });
  await page.evaluate(() => {
    delete (window as unknown as { __v2MotionProbe?: unknown }).__v2MotionProbe;
  });
  return samples;
}

function summariseMotion(samples: MotionSample[]) {
  const opacities = Array.from(new Set(samples.map((sample) => sample.opacity.toFixed(3))));
  const transforms = Array.from(new Set(samples.map((sample) => sample.transform)));
  let firstChangeAtMs: number | null = null;
  let lastChangeAtMs = 0;
  for (let index = 1; index < samples.length; index += 1) {
    if (samples[index].opacity.toFixed(3) === samples[index - 1].opacity.toFixed(3)) continue;
    firstChangeAtMs ??= samples[index].t;
    lastChangeAtMs = samples[index].t;
  }
  const opacityRampMs = firstChangeAtMs === null ? 0 : lastChangeAtMs - firstChangeAtMs;
  const startOpacity = samples.length > 0 ? samples[0].opacity.toFixed(3) : '0.000';
  const endOpacity = samples.length > 0 ? samples[samples.length - 1].opacity.toFixed(3) : '0.000';
  const intermediateFrames = samples.filter((sample) => {
    const value = sample.opacity.toFixed(3);
    return value !== startOpacity && value !== endOpacity;
  }).length;
  const translated = transforms.filter((transform) => {
    if (transform === 'none') return false;
    const matched = /matrix\(([^)]+)\)/.exec(transform);
    if (!matched) return true;
    const parts = matched[1].split(',').map((part) => Number.parseFloat(part.trim()));
    const [x = 0, y = 0] = [parts[4] ?? 0, parts[5] ?? 0];
    return Math.abs(x) > 0.01 || Math.abs(y) > 0.01;
  });
  return { opacities, transforms, translated, opacityRampMs, intermediateFrames };
}

async function setTheme(page: Page, theme: 'light' | 'dark'): Promise<void> {
  const world = theme === 'dark' ? 'obsidian' : 'atelier';
  await page.evaluate(
    ({ mode, worldTheme }) => {
      window.localStorage.setItem('superhabits.theme.mode', mode);
      window.localStorage.setItem('superhabits.v3.worldTheme', worldTheme);
    },
    { mode: theme, worldTheme: world },
  );
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
    .toBe(theme);
  await expect(sectionTab(page, TAB_LABELS.overview)).toBeVisible({ timeout: 30_000 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dbReady))
    .toBe('true');
}

async function showSection(page: Page, key: SectionKey): Promise<void> {
  await switchSection(page, key);
}

async function closeOverlay(page: Page): Promise<void> {
  const close = page.getByRole('dialog').getByRole('button', { name: /Close/i }).first();
  await expect(close).toBeVisible({ timeout: 15_000 });
  await close.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

async function prepare(page: Page, theme: 'light' | 'dark' = 'light'): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await seedFixture(page, 'TYPICAL');
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('tablist', { name: 'Section tabs' }).first()).toBeVisible({
    timeout: 30_000,
  });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dbReady))
    .toBe('true');
  if (theme !== 'light') await setTheme(page, theme);
}

type Overlay = 'settings' | 'quick-add';

const DIALOG_SCOPE = {
  settings: '#sh-section-panel-settings',
  'quick-add': '[role="dialog"][aria-label="Add to Your Day"]',
} as const;

async function openOverlay(page: Page, overlay: Overlay): Promise<string> {
  switch (overlay) {
    case 'settings': {
      await showSection(page, 'overview');
      await openSettingsScreen(page);
      await expect(page.locator('#sh-section-panel-settings')).toBeVisible({ timeout: 20_000 });
      await expect(
        page.locator('#sh-section-panel-settings').getByText('Theme and display', { exact: true }),
      ).toBeVisible({ timeout: 20_000 });
      await waitForSettledGeometry(page, DIALOG_SCOPE.settings);
      return DIALOG_SCOPE.settings;
    }
    case 'quick-add': {
      await showSection(page, 'overview');
      await page.getByRole('button', { name: 'Quick Add', exact: true }).first().click();
      await expect(page.getByRole('dialog', { name: 'Add to Your Day' })).toBeVisible({
        timeout: 20_000,
      });
      await waitForSettledGeometry(page, DIALOG_SCOPE['quick-add']);
      return DIALOG_SCOPE['quick-add'];
    }
  }
}

async function dismissOverlay(page: Page, overlay: Overlay): Promise<void> {
  if (overlay === 'settings') {
    await page.getByRole('button', { name: 'Close settings' }).click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toHaveCount(0);
    return;
  }
  await closeOverlay(page);
}

const OVERLAYS: { overlay: Overlay; surface: string }[] = [
  { overlay: 'settings', surface: 'settings' },
  { overlay: 'quick-add', surface: 'quick-add' },
];

function expectNoOverflow(result: Measurement, label: string): void {
  expect(result.pageOverflow, `${label}: the page never scrolls sideways`).toBeLessThanOrEqual(1);
  expect(result.horizontalEscapes, `${label}: no control escapes the viewport`).toEqual([]);
  expect(result.unfittedScrollers, `${label}: horizontal scrollers fit the viewport`).toEqual([]);
}

type PayloadColumn = {
  controls: number;
  textLeaves: number;
  width: number;
  regionCentres: number[];
};

async function measurePayloadColumn(page: Page, scopeSelector: string): Promise<PayloadColumn> {
  return page.evaluate(
    ({ interactiveSelector, scopeSelector: scope }) => {
      const root = document.querySelector(scope);
      if (!root) throw new Error(`v2-responsive-sweep: payload scope not found: ${scope}`);

      const isRendered = (node: HTMLElement): boolean => {
        let current: HTMLElement | null = node;
        while (current && current !== document.body) {
          if (current.getAttribute('aria-hidden') === 'true') return false;
          if (current.hasAttribute('inert')) return false;
          const style = getComputedStyle(current);
          if (style.display === 'none' || style.visibility === 'hidden') return false;
          if (Number.parseFloat(style.opacity) < 0.05) return false;
          current = current.parentElement;
        }
        return true;
      };

      let controls = 0;
      let textLeaves = 0;
      for (const candidate of Array.from(root.querySelectorAll(interactiveSelector))) {
        if (isRendered(candidate as HTMLElement)) controls += 1;
      }
      for (const element of Array.from(root.querySelectorAll<HTMLElement>('*'))) {
        if (element.children.length > 0) continue;
        if (!(element.textContent ?? '').trim()) continue;
        if (isRendered(element)) textLeaves += 1;
      }

      const box = root.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) {
        throw new Error(`v2-responsive-sweep: collapsed payload in ${scope}`);
      }
      return {
        controls,
        textLeaves,
        width: Math.round(box.width * 10) / 10,
        regionCentres: [Math.round((box.left + box.right) * 5) / 10],
      };
    },
    { interactiveSelector: INTERACTIVE_SELECTOR, scopeSelector },
  );
}

type ShellGeometry = {
  rail: { width: number; top: number; height: number } | null;
  fieldWidth: number;
  fieldCentre: number;
};

async function measureShell(page: Page): Promise<ShellGeometry> {
  return page.evaluate(() => {
    const tablist = document.querySelector<HTMLElement>('[aria-label="Section tabs"]');
    if (!tablist) {
      return {
        rail: null,
        fieldWidth: window.innerWidth,
        fieldCentre: Math.round((window.innerWidth / 2) * 10) / 10,
      };
    }
    // On desktop (>= 980px), the tablist ScrollView sits inside the full-height
    // 262px left studio rail (`left === 0`, `top === 0`, `width < innerWidth / 2`).
    let sideRail: HTMLElement | null = null;
    let cursor: HTMLElement | null = tablist;
    while (cursor && cursor !== document.body) {
      const r = cursor.getBoundingClientRect();
      if (
        Math.round(r.left) === 0 &&
        Math.round(r.top) === 0 &&
        r.height >= window.innerHeight - 2 &&
        r.width > 100 &&
        r.width < window.innerWidth / 2
      ) {
        // Keep the outermost match: the rail's own scroller fills it inside the border.
        sideRail = cursor;
      }
      cursor = cursor.parentElement;
    }
    const railEl = sideRail ?? tablist;
    const railBox = railEl.getBoundingClientRect();
    const railWidth = Math.round(railBox.width * 10) / 10;
    const isSideRail = sideRail !== null;
    const fieldWidth = window.innerWidth - (isSideRail ? railWidth : 0);
    return {
      rail: {
        width: railWidth,
        top: Math.round(railBox.y * 10) / 10,
        height: Math.round(railBox.height * 10) / 10,
      },
      fieldWidth,
      fieldCentre: Math.round((window.innerWidth - fieldWidth / 2) * 10) / 10,
    };
  });
}

type Inventory = Map<string, { surface: string; name: string; sizes: Set<string> }>;

async function collectSub44Inventory(page: Page): Promise<Inventory> {
  const inventory: Inventory = new Map();

  const audit = async (surface: string, scope: string) => {
    const result = await measure(page, scope);
    for (const target of result.undersizedTargets) {
      const key = `${surface}|${target.name}`;
      const entry = inventory.get(key) ?? { surface, name: target.name, sizes: new Set<string>() };
      entry.sizes.add(`${target.width}x${target.height}`);
      inventory.set(key, entry);
    }
  };

  for (const width of PHONE_WIDTHS) {
    await page.setViewportSize({ width, height: 844 });
    for (const section of SECTIONS) {
      await showSection(page, section);
      await waitForSettledGeometry(page, panelScope(section));
      await audit(section, panelScope(section));
    }
    for (const overlay of ['settings', 'quick-add'] as const) {
      await audit(overlay, await openOverlay(page, overlay));
      await dismissOverlay(page, overlay);
    }
  }

  return inventory;
}

function inventoryLines(inventory: Inventory): string[] {
  return Array.from(inventory.values())
    .map(
      (entry) =>
        `${entry.surface} › "${entry.name}" measured ${Array.from(entry.sizes)
          .sort()
          .join(', ')} px`,
    )
    .sort();
}

test.describe('V2 responsive sweep', () => {
  test('no surface overflows horizontally at 360/375/390/768/1280 in light and dark', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await prepare(page);

    for (const theme of ['light', 'dark'] as const) {
      await setTheme(page, theme);
      for (const width of ALL_WIDTHS) {
        await page.setViewportSize({ width, height: width >= 768 ? 900 : 844 });
        for (const section of SECTIONS) {
          await showSection(page, section);
          await waitForSettledGeometry(page, panelScope(section));
          expectNoOverflow(
            await measure(page, panelScope(section)),
            `${theme} ${width} ${section}`,
          );
        }
      }
    }

    await setTheme(page, 'light');
    for (const width of ALL_WIDTHS) {
      await page.setViewportSize({ width, height: width >= 768 ? 900 : 844 });
      for (const entry of OVERLAYS) {
        const scope = await openOverlay(page, entry.overlay);
        expectNoOverflow(await measure(page, scope), `light ${width} ${entry.surface}`);
        await dismissOverlay(page, entry.overlay);
      }
    }
  });

  test('every control reaches a 44px CSS hit area at phone widths', async ({ page }) => {
    test.setTimeout(180_000);
    await prepare(page);
    const inventory = await collectSub44Inventory(page);
    expect(
      inventoryLines(inventory),
      'every interactive control reaches a 44x44 CSS px hit area',
    ).toEqual([]);
  });

  test('the Focus (pomodoro) section reaches a 44px CSS hit area at phone widths', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await prepare(page);

    const offenders: string[] = [];
    for (const theme of ['light', 'dark'] as const) {
      await setTheme(page, theme);
      for (const width of PHONE_WIDTHS) {
        await page.setViewportSize({ width, height: 844 });
        await showSection(page, 'pomodoro');
        await waitForSettledGeometry(page, panelScope('pomodoro'));

        const instrument = await measure(page, panelScope('pomodoro'));
        for (const target of instrument.undersizedTargets) {
          offenders.push(
            `${theme} ${width} › "${target.name}" measured ${target.width}x${target.height} px`,
          );
        }
      }
    }

    expect(offenders, 'every Focus (pomodoro) control reaches a 44x44 CSS px hit area').toEqual([]);
  });

  test('wide viewports cap and centre the content column and swap the nav shell', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await prepare(page);

    // Below 980px the floating bottom dock owns the bottom edge and there is no side rail.
    await page.setViewportSize({ width: 768, height: 900 });
    await showSection(page, 'overview');
    const tabletShell = await measureShell(page);
    expect(tabletShell.rail, '768 overview: the bottom dock renders').not.toBeNull();
    expect(tabletShell.rail!.top, '768 overview: the dock sits at the bottom').toBeGreaterThan(600);

    for (const width of [768, 1024, 1280] as const) {
      await page.setViewportSize({ width, height: 900 });
      for (const section of SECTIONS) {
        await showSection(page, section);
        await waitForSettledGeometry(page, panelScope(section));

        const shell = await measureShell(page);
        const payload = await measurePayloadColumn(page, panelScope(section));
        expect(
          payload.controls,
          `${width} ${section}: the section renders interactive controls to measure`,
        ).toBeGreaterThan(1);
        expect(
          payload.textLeaves,
          `${width} ${section}: the section renders text to measure`,
        ).toBeGreaterThan(1);
        expect(
          shell.fieldWidth,
          `${width} ${section}: the content area is the viewport minus the side rail`,
        ).toBe(width - (shell.rail && shell.rail.top === 0 ? shell.rail.width : 0));

        // RebootAppShell ScrollView caps contentContainerStyle at maxWidth: 1180.
        const cap = 1180;
        expect(
          payload.width,
          `${width} ${section}: content is no wider than ${cap}px`,
        ).toBeLessThanOrEqual(cap + 1);
        expect(
          Math.max(...payload.regionCentres.map((centre) => Math.abs(centre - shell.fieldCentre))),
          `${width} ${section}: payload column is centred in the ${shell.fieldWidth}px content area`,
        ).toBeLessThanOrEqual(2);

        // V2 Living Sanctuary breakpoint: < 980px floating dock | >= 980px 262px left rail.
        if (width >= 980) {
          expect(shell.rail, `${width} ${section}: the side rail renders`).not.toBeNull();
          expect(shell.rail!.width, `${width} ${section}: side rail width`).toBe(262);
          expect(shell.rail!.top, `${width} ${section}: the rail starts at the top edge`).toBe(0);
          expect(
            shell.rail!.height,
            `${width} ${section}: the rail is full height`,
          ).toBeGreaterThan(600);
        } else {
          expect(shell.rail, `${width} ${section}: the bottom dock renders`).not.toBeNull();
          expect(
            shell.rail!.top,
            `${width} ${section}: the dock floats at the bottom`,
          ).toBeGreaterThan(600);
        }
      }
    }

    // Empty device check at wide viewports.
    await clearDatabase(page);
    for (const width of [768, 1280] as const) {
      await page.setViewportSize({ width, height: 900 });
      for (const section of SECTIONS) {
        await showSection(page, section);
        await waitForSettledGeometry(page, panelScope(section));
        const shell = await measureShell(page);
        const payload = await measurePayloadColumn(page, panelScope(section));
        expect(
          payload.controls,
          `empty ${width} ${section}: the section renders interactive controls to measure`,
        ).toBeGreaterThan(0);
        expect(
          payload.textLeaves,
          `empty ${width} ${section}: the section renders text to measure`,
        ).toBeGreaterThan(1);
        expect(
          payload.width,
          `empty ${width} ${section}: content capped at 1180px`,
        ).toBeLessThanOrEqual(1181);
        expect(
          Math.max(...payload.regionCentres.map((centre) => Math.abs(centre - shell.fieldCentre))),
          `empty ${width} ${section}: payload column is centred`,
        ).toBeLessThanOrEqual(2);
      }
    }

    // <= 390: exactly one section rail (the bottom dock) anchored to the bottom.
    await page.setViewportSize({ width: 390, height: 844 });
    for (const section of SECTIONS) {
      await showSection(page, section);
      await waitForSettledGeometry(page, panelScope(section));
      await expect(
        page.getByRole('tablist', { name: 'Section tabs' }),
        `390 ${section}: exactly one section rail`,
      ).toHaveCount(1);
      const box = (await page.getByRole('tablist', { name: 'Section tabs' }).boundingBox())!;
      expect(box.y, `390 ${section}: the dock is anchored to the bottom`).toBeGreaterThan(700);
    }
  });

  test('reduced motion leaves nothing running and nothing looping', async ({ page }) => {
    test.setTimeout(120_000);
    await prepare(page);

    const runningAnimations = () =>
      page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);

    const declaredAnimations = (scope: string) =>
      page.evaluate((scopeSelector) => {
        const root = document.querySelector(scopeSelector);
        if (!root) throw new Error(`v2-responsive-sweep: motion scope not found: ${scopeSelector}`);
        const offenders: string[] = [];
        for (const element of Array.from(root.querySelectorAll<HTMLElement>('*'))) {
          const style = getComputedStyle(element);
          if (style.animationName === 'none') continue;
          const longest = Math.max(
            ...style.animationDuration.split(',').map((value) => {
              const parsed = Number.parseFloat(value);
              return Number.isFinite(parsed) ? parsed * (value.includes('ms') ? 1 : 1000) : 0;
            }),
          );
          offenders.push(`${element.tagName}:${style.animationName}:${Math.round(longest)}ms`);
        }
        return offenders.slice(0, 6);
      }, scope);

    for (const width of [360, 390, 1280] as const) {
      await page.setViewportSize({ width, height: width >= 768 ? 900 : 844 });
      for (const section of SECTIONS) {
        await showSection(page, section);
        await expect
          .poll(runningAnimations, { timeout: 10_000, intervals: [50, 100, 150] })
          .toBe(0);
        expect(
          await declaredAnimations(panelScope(section)),
          `${width} ${section}: reduced motion declares no CSS animation`,
        ).toEqual([]);
      }
    }

    for (const entry of OVERLAYS) {
      await page.setViewportSize({ width: 390, height: 844 });
      const scope = await openOverlay(page, entry.overlay);
      await expect.poll(runningAnimations, { timeout: 10_000, intervals: [50, 100, 150] }).toBe(0);
      expect(
        await declaredAnimations(scope),
        `390 ${entry.surface}: reduced motion declares no CSS animation`,
      ).toEqual([]);
      await dismissOverlay(page, entry.overlay);
    }
  });

  test('reduced motion forbids JS-driven translation and long opacity ramps', async ({ page }) => {
    test.setTimeout(120_000);
    await prepare(page);

    const cases = ['todos', 'habits', 'pomodoro', 'calories'] as const;
    for (const width of [390, 1280] as const) {
      await page.setViewportSize({ width, height: width >= 768 ? 900 : 844 });
      for (const key of cases) {
        await showSection(page, 'overview');
        await waitForSettledGeometry(page, panelScope('overview'));

        const samples = await sampleMotion(page, `sh-section-panel-${key}`, async () => {
          await sectionTab(page, TAB_LABELS[key]).click();
        });
        await expect(sectionTab(page, TAB_LABELS[key])).toHaveAttribute('aria-selected', 'true');

        expect(
          samples.length,
          `${width} ${key}: the frame sampler captured the transition`,
        ).toBeGreaterThan(4);

        const motion = summariseMotion(samples);
        expect(
          samples[samples.length - 1]?.opacity,
          `${width} ${key}: the incoming panel reached full opacity`,
        ).toBeGreaterThanOrEqual(0.99);
        const evidence = `${width} ${key}: opacity ${motion.opacities.join(
          ' -> ',
        )} over ${motion.opacityRampMs}ms (${motion.intermediateFrames} intermediate frames); transforms ${JSON.stringify(
          motion.transforms.slice(0, 6),
        )}`;

        expect(motion.translated, `reduced motion must not translate — ${evidence}`).toEqual([]);
        expect(
          motion.opacityRampMs,
          `reduced-motion opacity may not ramp beyond 120ms — ${evidence}`,
        ).toBeLessThanOrEqual(120 + 16);
      }
    }
  });
});
