import { expect, Page } from '@playwright/test';

/**
 * Rail labels (V3 six-destination model after the W10 D3 validation gate —
 * measured evidence in `docs/ui-ux/v3-audit/w10/`). Every section owns a
 * destination, so `goToTab` clicks the rail directly. `health` remains a
 * valid AppSection for deep links, linked actions, and command routing, but
 * it has no bar destination.
 */
export const TAB_LABELS = {
  overview: 'Today',
  todos: 'Tasks',
  habits: 'Habits',
  pomodoro: 'Focus',
  workout: 'Workout',
  calories: 'Nutrition',
  momentum: 'Passport',
  health: 'Health',
} as const;

/**
 * The app's primary section rail (bottom bar on narrow viewports, side rail on
 * wide ones). Every rail destination is an ARIA `tab` of this `tablist`.
 *
 * Always resolve rail destinations through this helper rather than an
 * unscoped `getByRole('tab', { name })`: the Planning Hub, the Habit detail
 * modal, the Pomodoro presets and the Calories day navigator all render their
 * own tablists, and several reuse a section label (`Today`, `Timeline`,
 * `Settings`). An unscoped lookup then strict-matches two tabs and fails.
 */
export function sectionRail(page: Page) {
  return page.getByRole('tablist', { name: 'Section tabs' });
}

/** One rail destination inside the primary section rail. */
export function sectionTab(page: Page, label: string) {
  return sectionRail(page).getByRole('tab', { name: label, exact: true });
}

/**
 * Navigate to a V2 Living Sanctuary destination from a clean page load.
 * Handles both desktop (>= 980px, 7-item left rail) and mobile (< 980px, 6-tab
 * floating dock + top-bar Passport pill), then waits for `#sh-section-panel-${tab}`
 * and React input hydration.
 */
export async function goToTab(page: Page, tab: keyof typeof TAB_LABELS): Promise<void> {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  if (tab === 'health') {
    throw new Error("goToTab('health'): Health has no rail destination in V2 Living Sanctuary");
  }
  const rail = sectionRail(page);
  await rail.waitFor({ state: 'visible', timeout: 30_000 });
  const railTab = rail.getByRole('tab', { name: TAB_LABELS[tab], exact: true });
  if (tab === 'momentum' && (await railTab.count()) === 0) {
    await page
      .getByRole('button', { name: /^Open Passport/i })
      .first()
      .click();
  } else {
    await railTab.click();
  }
  await page.locator(`#sh-section-panel-${tab}`).waitFor({ state: 'visible', timeout: 30_000 });
  // Wait until React has hydrated controlled inputs before form-first specs type.
  await page
    .waitForFunction(
      () => {
        const inputs = Array.from(document.querySelectorAll('input'));
        if (inputs.length === 0) return true; // no inputs on this tab
        return inputs.some((el) => Object.keys(el).some((k) => k.startsWith('__reactFiber')));
      },
      { timeout: 10_000 },
    )
    .catch(() => {
      // If we time out waiting for React fibers (e.g. no inputs), proceed anyway
    });
}

/**
 * Focus and expand V2 `QuestBoardScreen`'s inline progressive task composer
 * (`Add a task...` + `Toggle task options`) so callers can immediately fill
 * title, priority, and notes.
 */
export async function openNewTodoModal(page: Page) {
  const panel = page.locator('#sh-section-panel-todos');
  const titleInput = panel.getByPlaceholder('Add a task...', { exact: true });
  await titleInput.waitFor({ state: 'visible', timeout: 15_000 });
  await titleInput.click();
  const toggleOptions = panel.getByRole('button', { name: 'Toggle task options', exact: true });
  if ((await toggleOptions.count()) > 0) {
    const toggleText = (await toggleOptions.textContent()) ?? '';
    if (/Priority & note/i.test(toggleText)) {
      await toggleOptions.click();
    }
  }
}

/**
 * Submit V2 `QuestBoardScreen`'s inline progressive task composer.
 * Clicks the `Add` button when non-empty (or submits via Enter when empty so
 * validation/boundary tests exercise the real empty-submit path). When
 * `waitForClose` is requested, waits for the composer input to clear after
 * persistence completes.
 */
export async function submitTodoModal(page: Page, options?: { waitForClose?: boolean }) {
  const panel = page.locator('#sh-section-panel-todos');
  const titleInput = panel.getByPlaceholder('Add a task...', { exact: true });
  const addButton = panel.getByRole('button', { name: 'Add', exact: true });
  if ((await addButton.count()) > 0) {
    await addButton.first().click();
  } else {
    await titleInput.press('Enter');
  }
  if (options?.waitForClose) {
    await expect(titleInput).toHaveValue('', { timeout: 15_000 });
    await expect(titleInput).not.toHaveAttribute('aria-busy', 'true', { timeout: 15_000 });
    await expect(panel.getByRole('button', { name: 'Adding...', exact: true })).toHaveCount(0, {
      timeout: 15_000,
    });
  }
}

/**
 * Returns the active task composer container (an open dialog if present,
 * otherwise V2 `QuestBoardScreen`'s active panel `#sh-section-panel-todos`).
 */
export async function openTodoDialog(page: Page) {
  const dialog = page.getByRole('dialog');
  if ((await dialog.count()) > 0) {
    return dialog;
  }
  return page.locator('#sh-section-panel-todos');
}

/** Today keeps kcal, focus minutes and XP in a disclosure below the checklists. */
export async function openTodayActivity(page: Page) {
  const toggle = page
    .locator('#sh-section-panel-overview')
    .getByRole('button', { name: 'Toggle daily energy and 7-day rhythm', exact: true });
  await expect(toggle).toBeVisible({ timeout: 15_000 });
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
}

/** Hard reload the page, bypassing SW cache. */
export async function hardReload(page: Page) {
  await page.reload({ waitUntil: 'domcontentloaded' });
}

/**
 * Wait for DB to be ready by checking for the absence of the
 * initializeDatabase error in the page's console output.
 * Call this after navigation if the test is DB-sensitive.
 */
export async function waitForDb(page: Page, timeout = 5_000) {
  await page.waitForFunction(() => document.documentElement.dataset.dbReady === 'true', null, {
    timeout,
  });
}
