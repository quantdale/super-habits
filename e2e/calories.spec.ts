import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp } from './helpers/dbHarness';
import { seedSql } from './helpers/seed';
import { clickCaloriesAddEntry, fillCalorieMacrosOnly, fillCaloriesMacros } from './helpers/forms';
import { browserLocalTodayKey } from './helpers/browserDate';
import { switchSection } from './helpers/oracles';

function stepperInput(page: Page, label: string) {
  return page
    .getByText(label, { exact: true })
    .locator("xpath=ancestor::*[contains(@class,'mb-3')][1]//input")
    .first();
}

async function openNutritionDefaultsInSettings(page: Page) {
  await page
    .getByRole('button', { name: /^(Open )?settings$/i })
    .first()
    .click();
  const heading = page.getByText('Daily calorie and macro goals', { exact: true });
  await expect(heading).toBeVisible({ timeout: 15_000 });
  await heading.scrollIntoViewIfNeeded();
  await expect(
    page.getByText('2000 kcal, 150g protein, 200g carbs, 65g fats.', { exact: true }),
  ).toBeVisible({ timeout: 15_000 });
}

test.describe('Calories', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'calories');
    await clearDatabase(page);
    await goToTab(page, 'calories');
  });

  test('leads with remaining calories, macros and four empty meals on first load', async ({
    page,
  }) => {
    const panel = page.locator('#sh-section-panel-calories');
    await expect(panel.getByRole('heading', { name: 'Nutrition', exact: true })).toBeVisible();
    await expect(panel.getByText('0 / 2,000 kcal')).toBeVisible();
    await expect(panel.getByText('2,000', { exact: true })).toBeVisible();
    await expect(panel.getByText('kcal remaining', { exact: true })).toBeVisible();
    for (const course of ['Breakfast', 'Lunch', 'Dinner', 'Snack']) {
      await expect(
        panel.getByRole('button', { name: `Log ${course}, 0 entries, 0 kcal`, exact: true }),
      ).toBeVisible();
    }
    await expect(panel.getByText('0g / 150g')).toBeVisible();
    await expect(panel.getByText('0g / 200g')).toBeVisible();
    await expect(panel.getByText('0g / 65g')).toBeVisible();
  });

  test('does not add entry with empty food name or invalid calories/macros', async ({ page }) => {
    await fillCalorieMacrosOnly(page, '10', '0', '0', '0');
    const dialog = page.getByRole('dialog', { name: 'Log food' });
    await expect(dialog.getByRole('button', { name: 'Log food', exact: true })).toBeDisabled();
    await clickCaloriesAddEntry(page);
    await expect(dialog).toBeVisible();

    // Valid name with invalid (0) kcal surfaces an accessible alert and writes nothing.
    await dialog.getByLabel('Meal name').fill('Zero energy');
    await dialog.getByLabel('Calories (kcal)').fill('0');
    await dialog.getByRole('button', { name: 'Log food', exact: true }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'Enter a valid calorie amount between 1 and 10,000 kcal.',
    );

    // Out-of-range macro (> 2,000 g) surfaces an accessible alert.
    await dialog.getByLabel('Calories (kcal)').fill('250');
    await dialog.getByLabel('Protein (g)').fill('2001');
    await dialog.getByRole('button', { name: 'Log food', exact: true }).click();
    await expect(dialog.getByRole('alert')).toHaveText('Protein must be between 0 and 2,000 g.');

    const rows = await queryRows(page, 'SELECT COUNT(*) AS n FROM calorie_entries');
    expect(Number(rows[0]?.n ?? -1)).toBe(0);
  });

  test('adds a calorie entry and updates daily total, vessels, and SQLite', async ({ page }) => {
    await fillCaloriesMacros(page, 'Chicken breast', '30', '0', '3', '0');
    await clickCaloriesAddEntry(page);

    const panel = page.locator('#sh-section-panel-calories');
    await expect(panel.getByText('Chicken breast', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(panel.getByText('147 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('1,853', { exact: true })).toBeVisible();
    await expect(panel.getByText('kcal remaining', { exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: /^Log .+, 1 entry, 147 kcal$/ })).toBeVisible();
    await expect(panel.getByText('P 30g · C 0g · F 3g', { exact: true })).toBeVisible();
    await expect(panel.getByText('30g / 150g')).toBeVisible();

    const oracleTodayKey = await browserLocalTodayKey(page);
    const rows = await queryRows(
      page,
      `SELECT food_name, calories, protein, carbs, fats, consumed_on FROM calorie_entries WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([
      {
        food_name: 'Chicken breast',
        calories: 147,
        protein: 30,
        carbs: 0,
        fats: 3,
        consumed_on: oracleTodayKey,
      },
    ]);
  });

  test('selects different meal courses and persists the chosen course', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-calories');
    await panel.getByRole('button', { name: 'Log food', exact: true }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Log food' });
    await expect(dialog).toBeVisible();

    for (const course of ['Breakfast', 'Lunch', 'Dinner', 'Snack']) {
      const chip = dialog.getByRole('button', { name: course, exact: true });
      await expect(chip).toBeVisible();
      await chip.click();
    }

    await dialog.getByRole('button', { name: 'Breakfast', exact: true }).click();
    await dialog.getByLabel('Meal name').fill('Morning eggs');
    await dialog.getByLabel('Calories (kcal)').fill('220');
    await dialog.getByLabel('Protein (g)').fill('18');
    await dialog.getByLabel('Carbs (g)').fill('2');
    await dialog.getByLabel('Fat (g)').fill('15');
    await dialog.getByRole('button', { name: 'Log food', exact: true }).click();

    await expect(dialog).toBeHidden({ timeout: 15_000 });
    await expect(panel.getByText('Morning eggs', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(panel.getByText('220 kcal', { exact: true }).first()).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT food_name, meal_type, calories FROM calorie_entries WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([{ food_name: 'Morning eggs', meal_type: 'breakfast', calories: 220 }]);
  });

  test('entry persists after reload', async ({ page }) => {
    await fillCaloriesMacros(page, 'Oats', '10', '40', '5', '5');
    await clickCaloriesAddEntry(page);

    const panel = page.locator('#sh-section-panel-calories');
    await expect(panel.getByText('Oats', { exact: true }).first()).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('235 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByRole('button', { name: /^Remove (?!one glass)/ })).toHaveCount(1);

    await page.reload({ waitUntil: 'load' });
    await goToTab(page, 'calories');

    await expect(panel.getByText('Oats', { exact: true }).first()).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('235 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByRole('button', { name: /^Remove (?!one glass)/ })).toHaveCount(1);

    const rows = await queryRows(
      page,
      `SELECT food_name, calories FROM calorie_entries WHERE deleted_at IS NULL`,
    );
    expect(rows).toEqual([{ food_name: 'Oats', calories: 235 }]);
  });

  test('Pantry supports one-tap logging and customize prefill without stale leak', async ({
    page,
  }) => {
    const panel = page.locator('#sh-section-panel-calories');
    await panel.getByRole('button', { name: 'Browse the food pantry', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Log food' });
    await expect(dialog.getByLabel('Search pantry')).toBeVisible();

    // One tap logs Avocado Toast & Poached Egg (420 kcal) and says so in place.
    await dialog.getByText('Avocado Toast & Poached Egg', { exact: true }).first().click();
    await expect(dialog.getByText(/^Logged Avocado Toast & Poached Egg to /)).toBeVisible({
      timeout: 15_000,
    });
    await expect(panel.getByText('420 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });

    // The pencil fills the entry form with the selected dish.
    await dialog.getByLabel('Customize Buttermilk Pancakes').click();
    await expect(dialog.getByLabel('Meal name')).toHaveValue('Buttermilk Pancakes');
    await expect(dialog.getByLabel('Calories (kcal)')).toHaveValue('520');
    await dialog.getByRole('button', { name: 'Log food', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });
    await expect(panel.getByText('940 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });

    // Opening a fresh course modal clears prior dish values (P24).
    await panel.getByRole('button', { name: 'Log food', exact: true }).first().click();
    await expect(dialog.getByLabel('Meal name')).toHaveValue('');
    await expect(dialog.getByLabel('Calories (kcal)')).toHaveValue('');
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();

    const rows = await queryRows(
      page,
      `SELECT food_name, calories FROM calorie_entries WHERE deleted_at IS NULL ORDER BY calories ASC`,
    );
    expect(rows).toEqual([
      { food_name: 'Avocado Toast & Poached Egg', calories: 420 },
      { food_name: 'Buttermilk Pancakes', calories: 520 },
    ]);
  });

  test('a portion scales a saved meal without changing its one-serving entry', async ({ page }) => {
    await seedSql(
      page,
      `INSERT INTO saved_meals (id,food_name,calories,protein,carbs,fats,fiber,meal_type,use_count,last_used_at,created_at) VALUES
        ('smeal_1700000000000_porridge','Porridge',300,10,50,6,7,'breakfast',3,'2026-01-01T00:00:00.000Z','2026-01-01T00:00:00.000Z');`,
    );
    await returnToApp(page);
    await goToTab(page, 'calories');
    const panel = page.locator('#sh-section-panel-calories');
    await panel.getByRole('button', { name: 'Log a recent or saved meal', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Log food' });
    await dialog.getByRole('button', { name: /^Review Porridge,/ }).click();
    // Focus follows the choice, so the next Tab reaches the portion controls.
    await expect(dialog.locator('#log-food-portion')).toBeFocused();
    await dialog.getByRole('button', { name: 'Dinner', exact: true }).click();
    await dialog.getByRole('button', { name: 'Increase portion', exact: true }).click();
    await expect(dialog.getByText('1.5 servings', { exact: true })).toBeVisible();
    await expect(dialog.getByLabel('Calories (kcal)')).toHaveValue('450');
    await dialog.getByRole('button', { name: 'Log food', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });
    await expect(panel.getByText('Porridge ×1.5', { exact: true })).toBeVisible();

    expect(
      await queryRows(
        page,
        `SELECT food_name, calories, protein, carbs, fats, fiber, meal_type FROM calorie_entries WHERE deleted_at IS NULL`,
      ),
    ).toEqual([
      {
        // The app's own portion carries an invisible mark that a typed "×1.5" never has.
        food_name: 'Porridge ×1.5\u200B',
        calories: 450,
        protein: 15,
        carbs: 75,
        fats: 9,
        fiber: 11,
        meal_type: 'dinner',
      },
    ]);
    expect(
      await queryRows(page, `SELECT calories FROM saved_meals WHERE food_name = 'Porridge'`),
    ).toEqual([{ calories: 300 }]);
  });

  test('a typed name ending in "×2" is reused whole, alone or in portions', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-calories');
    const dialog = page.getByRole('dialog', { name: 'Log food' });
    const submit = dialog.getByRole('button', { name: 'Log food', exact: true });
    const reuse = async (row: RegExp) => {
      await panel.getByRole('button', { name: 'Log a recent or saved meal', exact: true }).click();
      await dialog.getByLabel('Search recent and saved meals').fill('protein bar ×2');
      await dialog.getByRole('button', { name: row }).first().click();
    };

    await panel.getByRole('button', { name: 'Log Snack, 0 entries, 0 kcal', exact: true }).click();
    await dialog.getByLabel('Meal name').fill('Protein bar ×2');
    await dialog.getByLabel('Calories (kcal)').fill('401');
    await dialog.getByLabel('Protein (g)').fill('21');
    await submit.click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });

    await reuse(/^Review Protein bar ×2, Snack, 401 kcal/);
    await expect(dialog.getByLabel('Meal name')).toHaveValue('Protein bar ×2');
    await expect(dialog.getByText('1 serving', { exact: true })).toBeVisible();
    await expect(dialog.getByLabel('Calories (kcal)')).toHaveValue('401');
    await dialog.getByRole('button', { name: 'Decrease portion', exact: true }).click();
    await submit.click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });

    // The half portion reads back as half of the typed food, with its odd amounts exact.
    await reuse(/^Review Protein bar ×2 ×0\.5/);
    await expect(dialog.getByLabel('Meal name')).toHaveValue('Protein bar ×2');
    await expect(dialog.getByText('0.5 servings', { exact: true })).toBeVisible();
    for (let i = 0; i < 3; i += 1) {
      await dialog.getByRole('button', { name: 'Increase portion', exact: true }).click();
    }
    await expect(dialog.getByLabel('Calories (kcal)')).toHaveValue('802');
    await submit.click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });
    await expect(panel.getByText('1,404 / 2,000 kcal')).toBeVisible();

    expect(
      await queryRows(
        page,
        `SELECT food_name, calories, protein FROM calorie_entries WHERE deleted_at IS NULL ORDER BY calories`,
      ),
    ).toEqual([
      { food_name: 'Protein bar ×2 ×0.5\u200B', calories: 201, protein: 11 },
      { food_name: 'Protein bar ×2', calories: 401, protein: 21 },
      { food_name: 'Protein bar ×2 ×2\u200B', calories: 802, protein: 42 },
    ]);
    expect(
      await queryRows(page, `SELECT food_name, calories, protein, use_count FROM saved_meals`),
    ).toEqual([{ food_name: 'Protein bar ×2', calories: 401, protein: 21, use_count: 3 }]);
  });

  test('a calorie-only entry stores no macros and says so', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-calories');
    await panel.getByRole('button', { name: 'Log Snack, 0 entries, 0 kcal', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Log food' });
    await dialog.getByLabel('Meal name').fill('Office cake');
    await dialog.getByLabel('Calories (kcal)').fill('320');
    await dialog.getByRole('button', { name: 'Log food', exact: true }).click();
    await expect(panel.getByText('Calories only', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    expect(
      await queryRows(
        page,
        `SELECT food_name, meal_type, protein, carbs, fats, fiber FROM calorie_entries WHERE deleted_at IS NULL`,
      ),
    ).toEqual([
      { food_name: 'Office cake', meal_type: 'snack', protein: 0, carbs: 0, fats: 0, fiber: 0 },
    ]);
  });

  test('hydration carafe increments and persists across reload', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-calories');
    const remove = panel.getByRole('button', { name: 'Remove one glass', exact: true });
    await expect(remove).toBeDisabled();
    const add = panel.getByRole('button', { name: 'Add one glass of water', exact: true });
    await add.click();
    await add.click();
    await expect(panel.getByText('2 of 8 glasses', { exact: true })).toBeVisible();
    await remove.click();
    await expect(panel.getByText('1 of 8 glasses', { exact: true })).toBeVisible();
    await expect(panel.getByText('250 ml', { exact: true })).toBeVisible();

    await page.reload({ waitUntil: 'load' });
    await goToTab(page, 'calories');
    await expect(panel.getByText('1 of 8 glasses', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
  });

  test('nutrition defaults in Settings update calorie/macro targets and survive reload', async ({
    page,
  }) => {
    await openNutritionDefaultsInSettings(page);

    await stepperInput(page, 'Calories (kcal)').fill('1500');
    await stepperInput(page, 'Protein (g)').fill('180');
    await stepperInput(page, 'Carbs (g)').fill('220');
    await stepperInput(page, 'Fats (g)').fill('70');
    await page.getByRole('button', { name: 'Save nutrition defaults', exact: true }).click();
    await expect(
      page.getByText('1500 kcal, 180g protein, 220g carbs, 70g fats.', { exact: true }),
    ).toBeVisible({ timeout: 15_000 });

    await page.getByRole('button', { name: 'Close settings', exact: true }).click();
    await switchSection(page, 'calories');

    const panel = page.locator('#sh-section-panel-calories');
    await expect(panel.getByText('0 / 1,500 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('1,500', { exact: true })).toBeVisible();
    await expect(panel.getByText('0g / 180g')).toBeVisible();
    await expect(panel.getByText('0g / 220g')).toBeVisible();
    await expect(panel.getByText('0g / 70g')).toBeVisible();

    await page.reload({ waitUntil: 'load' });
    await goToTab(page, 'calories');
    await expect(panel.getByText('0 / 1,500 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('0g / 180g')).toBeVisible();

    const rows = await queryRows(page, `SELECT value FROM app_meta WHERE key = 'calorie_goal'`);
    expect(rows).toHaveLength(1);
    expect(JSON.parse(String(rows[0]?.value))).toEqual({
      calories: 1500,
      protein: 180,
      carbs: 220,
      fats: 70,
    });
  });

  test('Settings macro stepper clamps grams over 999 at 999 and rejects empty values', async ({
    page,
  }) => {
    await openNutritionDefaultsInSettings(page);

    const proteinField = stepperInput(page, 'Protein (g)');
    await proteinField.fill('1000');
    await expect(proteinField).toHaveValue('999');

    await proteinField.fill('');
    await page.getByRole('button', { name: 'Save nutrition defaults', exact: true }).click();
    await expect(page.getByRole('alert').first()).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT COUNT(*) AS n FROM app_meta WHERE key = 'calorie_goal'`,
    );
    expect(Number(rows[0]?.n ?? -1)).toBe(0);
  });

  test('failed calorie-goal write preserves editor and leaves Nutrition unchanged', async ({
    page,
  }) => {
    await seedSql(
      page,
      `CREATE TRIGGER reject_calorie_goal_write
         BEFORE INSERT ON app_meta
         WHEN NEW.key = 'calorie_goal'
         BEGIN SELECT RAISE(ABORT, 'goal-write-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'calories');
    await openNutritionDefaultsInSettings(page);

    const proteinField = stepperInput(page, 'Protein (g)');
    await proteinField.fill('180');
    await page.getByRole('button', { name: 'Save nutrition defaults', exact: true }).click();

    await expect(
      page.getByText('Unable to save nutrition defaults right now.', { exact: true }),
    ).toBeVisible({ timeout: 10_000 });
    await expect(proteinField).toHaveValue('180');

    await page.getByRole('button', { name: 'Close settings', exact: true }).click();
    await switchSection(page, 'calories');
    await expect(page.locator('#sh-section-panel-calories').getByText('0g / 150g')).toBeVisible();

    const rows = await queryRows(page, "SELECT value FROM app_meta WHERE key = 'calorie_goal'");
    expect(rows).toHaveLength(0);
  });

  test('partial backup-intent failure keeps the committed local calorie goal visible', async ({
    page,
  }) => {
    await seedSql(
      page,
      `CREATE TRIGGER reject_backup_settings_intent
         BEFORE INSERT ON sync_outbox
         WHEN NEW.entity = 'user_backup_settings'
         BEGIN SELECT RAISE(ABORT, 'backup-outbox-blocked'); END;`,
    );
    await returnToApp(page);
    await goToTab(page, 'calories');
    await openNutritionDefaultsInSettings(page);

    await stepperInput(page, 'Protein (g)').fill('180');
    await page.getByRole('button', { name: 'Save nutrition defaults', exact: true }).click();
    await expect(
      page.getByText('2000 kcal, 180g protein, 200g carbs, 65g fats.', { exact: true }),
    ).toBeVisible({ timeout: 15_000 });

    await page.getByRole('button', { name: 'Close settings', exact: true }).click();
    await switchSection(page, 'calories');
    await expect(page.locator('#sh-section-panel-calories').getByText('0g / 180g')).toBeVisible({
      timeout: 15_000,
    });

    const rows = await queryRows(page, "SELECT value FROM app_meta WHERE key = 'calorie_goal'");
    expect(rows).toHaveLength(1);
    expect(JSON.parse(String(rows[0]?.value))).toMatchObject({ protein: 180 });
  });
});
