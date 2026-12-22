/**
 * Runner-owned step interactions (`add-user-simulation-platform` task 3.1).
 *
 * Each function resolves ONE semantic step kind to a real browser interaction.
 * Where the parent harness has a dedicated helper (catalog `parentHelper`), the
 * function delegates to it; where the parent harness has no helper (catalog
 * `parentHelper: null`), the runner owns the selectors here — exactly the
 * contract the catalog's `note` fields promise ("selector lives in the runner,
 * never in scenario files").
 *
 * Every function returns a short, deterministic action-log label describing
 * what it did (used for the run's reproducibility fingerprint, task 3.5).
 * Selectors are quoted from the passing journey specs / feature source.
 */

import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { openNewTodoModal, submitTodoModal, TAB_LABELS } from '../../e2e/helpers/navigation';
import {
  clickCaloriesAddEntry,
  fillCaloriesMacros,
  fillRoutineName,
} from '../../e2e/helpers/forms';
import { ACTIVE_SECTION_SELECTOR, switchSection } from '../../e2e/helpers/oracles';
import { advanceToNextDay } from '../../e2e/helpers/clock';
import {
  setOffline,
  injectServerError,
  injectTimeout,
  injectMalformed,
  injectPartialFailure,
  clearInjectedFailures,
} from '../../e2e/helpers/failure';
import { returnToApp } from '../../e2e/helpers/dbHarness';
import type { SectionName, SemanticStep } from '../model/types';

/** Escape a literal string for use inside a RegExp. */
function escRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Ensure the page is on the app (reloads from DB context if needed). */
export async function ensureApp(page: Page): Promise<void> {
  await returnToAppSafe(page);
}

async function returnToAppSafe(page: Page): Promise<void> {
  // If we're on the app already, returnToApp is a full reload; avoid it when
  // the page is already on the app (cheap check: only reload when in DB ctx).
  if (page.url().includes('/__sh__/db/')) {
    await returnToApp(page);
  }
}

/**
 * Text lookup scoped to the active V2 studio panel (`#sh-section-panel-*`,
 * excluding `#sh-section-panel-settings`) so navigation rail badges or modal
 * chrome cannot collide with studio content assertions.
 */
export function activeScopedText(page: Page, text: string): ReturnType<Page['getByText']> {
  return page.locator(ACTIVE_SECTION_SELECTOR).getByText(text, { exact: true }).first();
}

/** Dismiss a full-screen V2 milestone celebration modal if an action triggered one. */
async function dismissMilestoneIfOpen(page: Page): Promise<void> {
  const cta = page
    .getByRole('button', {
      name: /^(?:Celebrate|Celebrate & Continue|Admire Conservatory|Lock In Gains|Continue|Keep the streak going)$/,
    })
    .first();
  if ((await cta.count()) > 0 && (await cta.isVisible().catch(() => false))) {
    await cta.click();
    await cta.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => {});
  }
}

const TODO_PRIORITY_LABELS: Record<'urgent' | 'normal' | 'low', string> = {
  urgent: 'Priority Urgent',
  normal: 'Priority Focus',
  low: 'Priority Chill',
};

const MEAL_COURSE_LABELS: Record<'breakfast' | 'lunch' | 'dinner' | 'snack', string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snacks & Drinks',
};

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */

export async function actionSwitchSection(page: Page, tab: SectionName): Promise<string> {
  await ensureApp(page);
  await dismissMilestoneIfOpen(page);
  await switchSection(page, tab);
  return `switchSection ${tab}`;
}

export async function actionOpenSettings(page: Page): Promise<string> {
  await ensureApp(page);
  await page
    .getByRole('button', { name: /^(Open )?settings$/i })
    .first()
    .click();
  await expect(page.getByText('Theme and display', { exact: true })).toBeVisible({
    timeout: 15_000,
  });
  // Return from the dedicated Settings page via its "Close settings" control.
  await page.getByRole('button', { name: 'Close settings', exact: true }).click();
  await expect(page.getByText('Theme and display', { exact: true })).toHaveCount(0);
  return 'openSettings';
}

/**
 * Save the daily calorie goal through the Settings → Nutrition defaults UI.
 * The settings save path enqueues the recoverable `user_backup_settings`
 * snapshot, so this step exercises the allowlisted settings contract that a
 * V2 backup must certify.
 */
export async function actionSetCalorieGoal(
  page: Page,
  step: Extract<SemanticStep, { kind: 'setCalorieGoal' }>,
): Promise<string> {
  await ensureApp(page);
  await page
    .getByRole('button', { name: /^(Open )?settings$/i })
    .first()
    .click();
  await expect(page.getByText('Theme and display', { exact: true })).toBeVisible({
    timeout: 15_000,
  });
  const caloriesInput = page.getByRole('textbox', { name: 'Calories (kcal)' });
  await caloriesInput.waitFor({ state: 'visible', timeout: 10_000 });
  await caloriesInput.fill(String(step.calories));
  await page
    .getByRole('button', { name: 'Save nutrition defaults', exact: true })
    .click({ force: true });
  // The save commits (button cycles Saving... back to the idle label); the
  // in-app notice or form state updates asynchronously.
  await expect(
    page.getByRole('button', { name: 'Save nutrition defaults', exact: true }),
  ).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Close settings', exact: true }).click();
  await expect(page.getByText('Theme and display', { exact: true })).toHaveCount(0);
  return `setCalorieGoal calories=${step.calories}`;
}

/* ------------------------------------------------------------------ */
/* Entity actions                                                      */
/* ------------------------------------------------------------------ */

export async function actionCreateTodo(
  page: Page,
  step: Extract<SemanticStep, { kind: 'createTodo' }>,
): Promise<string> {
  await ensureApp(page);
  await switchSection(page, 'todos');
  await openNewTodoModal(page);
  const panel = page.locator('#sh-section-panel-todos');
  const titleInput = panel.getByPlaceholder('Add a task...', { exact: true });
  await titleInput.fill(step.title);
  // QuestBoardScreen keeps its selected priority across adds, so always align
  // the priority chip with the requested priority (defaulting to 'normal').
  const targetPriority = step.priority ?? 'normal';
  const priorityBtn = panel
    .getByRole('button', { name: TODO_PRIORITY_LABELS[targetPriority], exact: true })
    .first();
  if ((await priorityBtn.count()) > 0) {
    await priorityBtn.click();
  }
  await submitTodoModal(page, { waitForClose: true });
  return `createTodo title=${JSON.stringify(step.title)} priority=${targetPriority}`;
}

export async function actionToggleTodo(
  page: Page,
  step: Extract<SemanticStep, { kind: 'toggleTodo' }>,
): Promise<string> {
  await ensureApp(page);
  await switchSection(page, 'todos');
  await toggleTodoCheckboxForTitle(page, step.title);
  await dismissMilestoneIfOpen(page);
  return `toggleTodo title=${JSON.stringify(step.title)}`;
}

/**
 * Use V2 `QuestBoardScreen`'s semantic checkbox (`Complete <title>` / `Reopen <title>`).
 * Switches to the `Completed` filter chip when reopening a completed task, and
 * waits for the old state label to unmount so downstream SQL oracles observe
 * the committed write.
 */
async function toggleTodoCheckboxForTitle(page: Page, title: string): Promise<void> {
  const section = page.locator('#sh-section-panel-todos');
  const namePattern = new RegExp(`^(?:Complete|Reopen) ${escRegExp(title)}$`);
  let checkbox = section.getByRole('checkbox', { name: namePattern }).first();
  let switchedToCompleted = false;
  if ((await checkbox.count()) === 0) {
    const completedChip = section.getByRole('button', { name: /^Completed\b/i }).first();
    if ((await completedChip.count()) > 0) {
      await completedChip.click();
      switchedToCompleted = true;
      checkbox = section.getByRole('checkbox', { name: namePattern }).first();
    }
  }
  await expect(checkbox).toBeVisible({ timeout: 15_000 });
  const oldLabel = await checkbox.getAttribute('aria-label');
  if (!oldLabel) throw new Error('Todo checkbox is missing its semantic label');
  await checkbox.click();
  await expect(section.getByRole('checkbox', { name: oldLabel, exact: true })).toHaveCount(0, {
    timeout: 15_000,
  });
  if (switchedToCompleted) {
    const todayChip = section.getByRole('button', { name: /^Today\b/i }).first();
    if ((await todayChip.count()) > 0) {
      await todayChip.click();
    }
  }
}

/**
 * Runner-owned across-surfaces check. The parent's `oracles.expectAcrossSurfaces`
 * uses `getByText(text).first()` without a visibility filter; because Overview
 * stays mounted behind the active tab, its (hidden) copy can be first in DOM
 * order and the assertion wrongly targets it. This version scopes every text
 * lookup to visible nodes, on each tab and optionally after a reload.
 */
export async function runnerExpectAcrossSurfaces(
  page: Page,
  opts: {
    text: string;
    tabs: SectionName[];
    afterReload?: boolean;
  },
): Promise<void> {
  await ensureApp(page);
  const checkVisible = async (): Promise<void> => {
    for (const tab of opts.tabs) {
      await switchSection(page, tab);
      await activeScopedText(page, opts.text).waitFor({ state: 'visible', timeout: 15_000 });
    }
  };
  await checkVisible();
  if (opts.afterReload) {
    await returnToApp(page);
    await switchSection(page, opts.tabs[0]);
    await activeScopedText(page, opts.text).waitFor({ state: 'visible', timeout: 15_000 });
  }
}

export async function actionCreateHabit(
  page: Page,
  step: Extract<SemanticStep, { kind: 'createHabit' }>,
): Promise<string> {
  await ensureApp(page);
  await switchSection(page, 'habits');
  const section = page.locator('#sh-section-panel-habits');
  const nameField = page.getByLabel('Habit name');
  for (let attempt = 0; attempt < 3; attempt++) {
    await section.getByRole('button', { name: 'Add habit', exact: true }).first().click();
    try {
      await nameField.waitFor({ state: 'visible', timeout: 8_000 });
      break;
    } catch {
      // retry
    }
  }
  await nameField.fill(step.name);
  // HabitGardenScreen defaults its Daily target input to '8'; always set the
  // explicit target (defaulting to 1) so persisted target_per_day matches step.
  const target = String(step.targetPerDay ?? 1);
  const targetInput = page.getByLabel('Daily target value');
  await targetInput.fill(target);
  await expect(targetInput).toHaveValue(target);
  await page.getByRole('button', { name: 'Create Habit', exact: true }).click();
  await expect(activeScopedText(page, step.name)).toBeVisible({ timeout: 15_000 });
  return `createHabit name=${JSON.stringify(step.name)} target=${step.targetPerDay ?? 1}`;
}

export async function actionTickHabit(
  page: Page,
  step: Extract<SemanticStep, { kind: 'tickHabit' }>,
): Promise<string> {
  await ensureApp(page);
  await switchSection(page, 'habits');
  const section = page.locator('#sh-section-panel-habits');
  const detailsBtn = section
    .getByRole('button', {
      name: new RegExp(`^Open ${escRegExp(step.name)} details\\.`),
    })
    .first();
  await expect(detailsBtn).toBeVisible({ timeout: 15_000 });
  const card = detailsBtn.locator('..');
  const checkInBtn = card
    .getByRole('button', { name: /^(?:Check In Today|Check in \+1 \(\d+\/\d+\)|Completed)$/ })
    .first();
  await expect(checkInBtn).toBeVisible({ timeout: 15_000 });
  const times = step.times ?? 1;
  for (let i = 0; i < times; i++) {
    const before = await detailsBtn.getAttribute('aria-label');
    await checkInBtn.click();
    await expect
      .poll(() => detailsBtn.getAttribute('aria-label'), { timeout: 15_000 })
      .not.toBe(before);
    await dismissMilestoneIfOpen(page);
  }
  return `tickHabit name=${JSON.stringify(step.name)} x${times}`;
}

export async function actionLogCalories(
  page: Page,
  step: Extract<SemanticStep, { kind: 'logCalories' }>,
): Promise<string> {
  await ensureApp(page);
  await switchSection(page, 'calories');
  const cal = Math.max(0, Math.round(Number(step.calories) || 0));
  const carbs = Math.round(cal / 4);
  await fillCaloriesMacros(page, step.food, '0', String(carbs), '0', '0');
  const dialog = page.getByRole('dialog').filter({ hasText: 'Log a Meal' }).first();
  const modalScope =
    (await dialog.count()) > 0 && (await dialog.isVisible().catch(() => false)) ? dialog : page;
  const foodInput = modalScope.getByPlaceholder(/^Meal name/i).first();
  await expect.poll(() => foodInput.inputValue(), { timeout: 5_000 }).toBe(step.food);
  // Ensure the exact requested calorie figure is persisted even when cal is not a multiple of 4.
  if (carbs * 4 !== cal) {
    await modalScope
      .getByText('KCAL', { exact: true })
      .locator('..')
      .locator('input')
      .first()
      .fill(String(cal));
  }
  if (step.mealType) {
    const courseLabel = MEAL_COURSE_LABELS[step.mealType];
    await modalScope.getByRole('button', { name: courseLabel, exact: true }).first().click();
  }
  await clickCaloriesAddEntry(page);
  await expect(activeScopedText(page, step.food)).toBeVisible({
    timeout: 15_000,
  });
  await expect(activeScopedText(page, String(cal))).toBeVisible({ timeout: 15_000 });
  return `logCalories food=${JSON.stringify(step.food)} kcal=${cal}`;
}

export async function actionBuildRoutine(
  page: Page,
  step: Extract<SemanticStep, { kind: 'buildRoutine' }>,
): Promise<string> {
  await ensureApp(page);
  await switchSection(page, 'workout');
  await fillRoutineName(page, step.name);
  await page.getByRole('button', { name: 'Save Routine', exact: true }).click();
  await expect(activeScopedText(page, step.name)).toBeVisible({ timeout: 15_000 });
  return `buildRoutine name=${JSON.stringify(step.name)}`;
}

export async function actionStartPomodoro(
  page: Page,
  step: Extract<SemanticStep, { kind: 'startPomodoro' }>,
): Promise<string> {
  await ensureApp(page);
  await switchSection(page, 'pomodoro');
  const mode = step.mode ?? 'focus';
  const section = page.locator('#sh-section-panel-pomodoro');
  const toggleBtn = section.getByRole('button', { name: /^(?:Start|Resume|Pause)$/ }).first();
  // Start is disabled until a stored session has been recovered. Reading it any
  // earlier could mistake a recovered running session for an idle timer.
  await expect(toggleBtn).toBeEnabled({ timeout: 15_000 });
  const label =
    (await toggleBtn.getAttribute('aria-label')) ?? (await toggleBtn.textContent()) ?? '';
  if (!/Pause/i.test(label)) {
    await toggleBtn.click();
  }
  await expect(section.getByRole('button', { name: 'Pause', exact: true })).toBeEnabled({
    timeout: 10_000,
  });
  return `startPomodoro mode=${mode}`;
}

/* ------------------------------------------------------------------ */
/* Realism (behavior engine drives timing + injections)                */
/* ------------------------------------------------------------------ */

/**
 * `waitThinkTime` is a plan-level concern: the behavior engine's `buildRunPlan`
 * (task 2.x) assigns `thinkTimeMs` per step — the runner waits that before
 * executing the step (see `execute.ts`). This action therefore only records
 * the declared wait in the action log; it does not double-wait.
 */
export function actionWaitThinkTime(
  _page: Page,
  step: Extract<SemanticStep, { kind: 'waitThinkTime' }>,
): string {
  return `waitThinkTime ms=${step.ms ?? 0}`;
}

export function actionMaybeMakeMistake(
  _page: Page,
  step: Extract<SemanticStep, { kind: 'maybeMakeMistake' }>,
): string {
  // The behavior engine attaches per-step injections from the persona's rates
  // (`dispatchWithInjection` in execute.ts). A step authored as
  // `maybeMakeMistake` records its declared injection (or 'none') here.
  const injection = step.injection ?? 'none';
  return `maybeMakeMistake injection=${injection}`;
}

export function actionAbandonForm(_page: Page): string {
  // Deterministic mode: no abandonment. The negative-oracle pattern asserts
  // nothing persisted (the caller wraps this with an `unchanged` oracle).
  return 'abandonForm none';
}

/* ------------------------------------------------------------------ */
/* Environment                                                         */
/* ------------------------------------------------------------------ */

export async function actionGoOffline(page: Page): Promise<string> {
  await setOffline(page, true);
  return 'goOffline';
}

export async function actionGoOnline(page: Page): Promise<string> {
  await setOffline(page, false);
  return 'goOnline';
}

export async function actionAdvanceClockToNextDay(
  page: Page,
  step: Extract<SemanticStep, { kind: 'advanceClockToNextDay' }>,
): Promise<string> {
  const days = step.days ?? 1;
  await advanceToNextDay(page, { days, afterMidnightMs: step.afterMidnightMs ?? 60_000 });
  return `advanceClockToNextDay days=${days}`;
}

export async function actionInjectFailure(
  page: Page,
  step: Extract<SemanticStep, { kind: 'injectFailure' }>,
): Promise<string> {
  const { failure, status, entities } = step;
  switch (failure) {
    case 'server-error':
      await injectServerError(page, { status: status ?? 503 });
      break;
    case 'timeout':
      await injectTimeout(page);
      break;
    case 'malformed':
      await injectMalformed(page);
      break;
    case 'partial':
      await injectPartialFailure(page, {
        failingEntities: entities ?? ['todos'],
        status: status ?? 503,
      });
      break;
    case 'offline':
      await setOffline(page, true);
      break;
  }
  return `injectFailure ${failure}`;
}

export async function actionClearFailures(page: Page): Promise<string> {
  await clearInjectedFailures(page);
  return 'clearFailures';
}

export async function actionReloadApp(page: Page): Promise<string> {
  await returnToApp(page);
  return 'reloadApp';
}

/* ------------------------------------------------------------------ */
/* Verification                                                        */
/* ------------------------------------------------------------------ */

export async function actionExpectAcrossSurfaces(
  page: Page,
  step: Extract<SemanticStep, { kind: 'expectAcrossSurfaces' }>,
): Promise<string> {
  await runnerExpectAcrossSurfaces(page, {
    text: step.text,
    tabs: step.tabs,
    afterReload: step.afterReload,
  });
  return `expectAcrossSurfaces text=${JSON.stringify(step.text)} tabs=${step.tabs.join(',')}`;
}

/** Export TAB_LABELS for the journey harness's JourneyContext-like callers. */
export const SECTION_LABELS = TAB_LABELS;
