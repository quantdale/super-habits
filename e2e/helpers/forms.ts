import { type Page } from '@playwright/test';

function inputAfterLabel(page: Page, label: string) {
  return page
    .getByText(label, { exact: true })
    .locator("xpath=ancestor::*[contains(@class,'mb-3')][1]//input")
    .first();
}

/**
 * Fill a calorie-entry input by its accessibilityLabel (`aria-label` on web).
 * After the hydration fix in goToTab the inputs are React-controlled, so
 * force:true fills fire onChange correctly. Using an attribute CSS selector
 * rather than getByRole saves ~250ms per fill — critical for the 20-entry
 * boundary test (100 fill operations, 120 s budget).
 */
async function fillByAriaLabel(page: Page, ariaLabel: string, value: string) {
  await page.locator(`input[aria-label="${ariaLabel}"]`).fill(value, { force: true });
}

export async function fillCalorieMacrosOnly(
  page: Page,
  protein: string,
  carbs: string,
  fats: string,
  fiber: string,
) {
  await fillByAriaLabel(page, 'Calories entry protein', protein);
  await fillByAriaLabel(page, 'Calories entry carbs', carbs);
  await fillByAriaLabel(page, 'Calories entry fat', fats);
  await fillByAriaLabel(page, 'Calories entry fiber', fiber);
}

/**
 * Clicks the calories "Add entry" primary button.
 * RN Web exposes the submit Pressable as a generic clickable node, not a semantic button.
 * The header title matches the same copy, so target the last exact text match.
 */
export async function clickCaloriesAddEntry(page: Page) {
  await page.getByText('Add entry', { exact: true }).last().click({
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
  await fillByAriaLabel(page, 'Calories entry protein', protein);
  await fillByAriaLabel(page, 'Calories entry carbs', carbs);
  await fillByAriaLabel(page, 'Calories entry fat', fats);
  await fillByAriaLabel(page, 'Calories entry fiber', fiber);
  await fillByAriaLabel(page, 'Calories entry food', food);
}

/**
 * RN Web TextField DOM: label div + input under a shared wrapper; avoid global input.nth
 * so hidden/offscreen tab inputs do not steal indices.
 */
export async function fillRoutineName(page: Page, name: string) {
  const input = inputAfterLabel(page, 'Routine name');
  // fill() commits the value in ONE input event; char-by-char type() drops
  // characters on the heavier redesigned screen (controlled-input race).
  await input.fill(name);
}
