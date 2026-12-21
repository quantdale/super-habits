import { type Locator, type Page } from '@playwright/test';

const MEAL_NAME_PLACEHOLDER = /^Meal name/i;
const ROUTINE_NAME_PLACEHOLDER = 'e.g. Push Day Sculpt';

/** Pure macro-to-kcal derivation matching `features/calories/calories.domain.ts`
 * (kept inline so the standalone CommonJS simulation compiler needs no `@/` alias). */
function deriveKcalFromMacros(
  protein: string,
  carbs: string,
  fats: string,
  fiber: string,
): number | null {
  const p = Number(protein.trim() || '0');
  const c = Number(carbs.trim() || '0');
  const f = Number(fats.trim() || '0');
  const fi = Number(fiber.trim() || '0');
  if (![p, c, f, fi].every(Number.isFinite)) return null;
  const digestibleCarbs = Math.max(0, c - fi);
  return Math.max(0, Math.round(p * 4 + digestibleCarbs * 4 + fi * 2 + f * 9));
}

function getMealDialog(page: Page): Locator {
  return page.getByRole('dialog').filter({ hasText: 'Log a Meal' }).first();
}

async function getMealModalScope(page: Page): Promise<Page | Locator> {
  const dialog = getMealDialog(page);
  if ((await dialog.count()) > 0 && (await dialog.isVisible().catch(() => false))) {
    return dialog;
  }
  return page;
}

/** Yield one browser macrotask turn without depending on Playwright's fake clock. */
async function waitForBrowserTaskTurn(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => resolve();
        channel.port2.postMessage(undefined);
      }),
  );
}

/**
 * Ensure V2 `FlavorKitchenScreen`'s "Log a Meal" modal is open and stable.
 * In tight sequential loops (e.g. logging multiple meals back-to-back), waits
 * for any in-flight save/close transition to settle before deciding whether to
 * reuse an already-open dialog or reopen it via "Plate Meal".
 */
async function ensureMealModalOpen(page: Page): Promise<Page | Locator> {
  const dialog = getMealDialog(page);
  const savingButton = dialog.getByRole('button', { name: 'Saving...', exact: true });

  if (await savingButton.isVisible().catch(() => false)) {
    await savingButton.waitFor({ state: 'hidden', timeout: 15_000 });
  }

  if (await dialog.isVisible().catch(() => false)) {
    await waitForBrowserTaskTurn(page);
    if (await savingButton.isVisible().catch(() => false)) {
      await savingButton.waitFor({ state: 'hidden', timeout: 15_000 });
    }
    await waitForBrowserTaskTurn(page);
  }

  const dialogInput = dialog.getByPlaceholder(MEAL_NAME_PLACEHOLDER).first();
  if (
    !(await dialog.isVisible().catch(() => false)) ||
    !(await dialogInput.isVisible().catch(() => false))
  ) {
    const panel = page.locator('#sh-section-panel-calories');
    const panelTrigger = panel.getByRole('button', { name: 'Plate Meal', exact: true }).first();
    if ((await panelTrigger.count()) > 0) {
      await panelTrigger.click();
    } else {
      await page.getByRole('button', { name: 'Plate Meal', exact: true }).first().click();
    }
    await dialog.waitFor({ state: 'visible', timeout: 15_000 });
    await dialogInput.waitFor({ state: 'visible', timeout: 15_000 });
    await waitForBrowserTaskTurn(page);
    await dialogInput.waitFor({ state: 'visible', timeout: 5_000 });
  }
  return dialog;
}

/** Locate a V2 `FlavorKitchenScreen` modal field by its KickerLabel text. */
function mealFieldByLabel(scope: Page | Locator, label: string): Locator {
  return scope.getByText(label, { exact: true }).locator('..').locator('input').first();
}

async function fillMacrosInScope(
  scope: Page | Locator,
  protein: string,
  carbs: string,
  fats: string,
  fiber: string,
) {
  const derivedKcal = deriveKcalFromMacros(protein, carbs, fats, fiber);
  if (derivedKcal !== null) {
    await mealFieldByLabel(scope, 'KCAL').fill(String(derivedKcal));
  }
  await mealFieldByLabel(scope, 'PRO (g)').fill(protein);
  await mealFieldByLabel(scope, 'CARB (g)').fill(carbs);
  await mealFieldByLabel(scope, 'FAT (g)').fill(fats);
  // FlavorKitchenScreen currently persists fiber as 0 without a dedicated input;
  // fill it automatically if a future modal revision exposes a FIBER (g) field.
  const fiberLabel = scope.getByText(/^FIBER\b/i).first();
  if ((await fiberLabel.count()) > 0) {
    await fiberLabel.locator('..').locator('input').first().fill(fiber);
  }
}

export async function fillCalorieMacrosOnly(
  page: Page,
  protein: string,
  carbs: string,
  fats: string,
  fiber: string,
) {
  const scope = await ensureMealModalOpen(page);
  await fillMacrosInScope(scope, protein, carbs, fats, fiber);
}

/**
 * Clicks V2 `FlavorKitchenScreen`'s "Plate Meal" submit button inside the open
 * meal modal (`Log a Meal`). Uses `force: true` so negative/boundary tests that
 * attempt to submit an empty meal name do not time out on a disabled button.
 */
export async function clickCaloriesAddEntry(page: Page) {
  const scope = await getMealModalScope(page);
  await scope.getByRole('button', { name: 'Plate Meal', exact: true }).last().click({
    force: true,
    timeout: 30_000,
  });
}

export async function fillCaloriesMacros(
  page: Page,
  food: string,
  protein: string,
  carbs: string,
  fats: string,
  fiber: string,
) {
  const scope = await ensureMealModalOpen(page);
  await scope.getByPlaceholder(MEAL_NAME_PLACEHOLDER).first().fill(food);
  await fillMacrosInScope(scope, protein, carbs, fats, fiber);
}

/**
 * Fill V2 `EnergyArenaScreen`'s `PROGRAM BUILDER` ("Create Routine") modal
 * routine-name input (`placeholder="e.g. Push Day Sculpt"`). Opens the modal
 * via "New Routine" if it is not already visible.
 */
export async function fillRoutineName(page: Page, name: string) {
  const input = page.getByPlaceholder(ROUTINE_NAME_PLACEHOLDER, { exact: true }).first();
  if (!(await input.isVisible().catch(() => false))) {
    const panel = page.locator('#sh-section-panel-workout');
    const panelTrigger = panel.getByRole('button', { name: 'New Routine', exact: true }).first();
    if ((await panelTrigger.count()) > 0) {
      await panelTrigger.click();
    } else {
      await page.getByRole('button', { name: 'New Routine', exact: true }).first().click();
    }
    await input.waitFor({ state: 'visible', timeout: 15_000 });
  }
  await input.fill(name);
}
