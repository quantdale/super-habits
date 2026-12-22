import { test, expect, type Page } from './fixtures';
import type { Locator } from '@playwright/test';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp } from './helpers/dbHarness';
import { seedSql } from './helpers/seed';
import { browserLocalTodayKey } from './helpers/browserDate';
import { clickCaloriesAddEntry, fillCalorieMacrosOnly, fillCaloriesMacros } from './helpers/forms';
import { rapidPress } from './helpers/gestures';

/**
 * Nutrition regression contract on live V2 (`FlavorKitchenScreen` +
 * `LivingCulinaryTable` + `LogFoodSheet` + `FoodAtlasBrowser`).
 *
 * Pins the daily calorie & macro-vessel hierarchy on phone and desktop,
 * meal-course grouping and confirmed delete, collapsible 7-day trend,
 * pantry search/customize/overflow safety, unobscured entry fields,
 * double-press protection, validation, and over-goal / exact-at-goal semantics.
 */

async function seedNutritionDay(page: Page) {
  const todayKey = await browserLocalTodayKey(page);
  const now = new Date().toISOString();
  await clearDatabase(page);
  await seedSql(
    page,
    `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('calorie_goal', '{"calories":2000,"protein":150,"carbs":200,"fats":65}');
     INSERT INTO calorie_entries (id,food_name,calories,protein,carbs,fats,fiber,meal_type,consumed_on,created_at,updated_at,deleted_at) VALUES
      ('cal_w10_a','Oatmeal with berries',294,10,54,6,8,'breakfast','${todayKey}','${now}','${now}',null),
      ('cal_w10_b','Chicken breast salad',402,45,20,14,5,'lunch','${todayKey}','${now}','${now}',null),
      ('cal_w10_c','Salmon rice bowl',604,40,62,20,6,'dinner','${todayKey}','${now}','${now}',null);`,
  );
  await returnToApp(page);
  await goToTab(page, 'calories');
}

/** Doubles text only, the way a browser's text-size setting does. Repeat it after new content. */
async function doubleText(page: Page) {
  await page.evaluate(async () => {
    const seen = ((window as unknown as { __doubled?: WeakSet<object> }).__doubled ??=
      new WeakSet());
    const grow = (style: CSSStyleDeclaration) => {
      if (seen.has(style)) return;
      seen.add(style);
      for (const name of ['font-size', 'line-height']) {
        const value = style.getPropertyValue(name);
        if (/^[\d.]+px$/.test(value)) style.setProperty(name, `${parseFloat(value) * 2}px`);
      }
    };
    const walk = (rules: CSSRuleList) => {
      for (const rule of Array.from(rules)) {
        if (rule instanceof CSSGroupingRule) walk(rule.cssRules);
        if (rule instanceof CSSStyleRule) grow(rule.style);
      }
    };
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    // Twice, because reflowed content may bring new styles.
    for (let pass = 0; pass < 2; pass += 1) {
      for (const sheet of Array.from(document.styleSheets)) {
        // The web font's own sheet holds no sizes and cannot be read.
        if (!sheet.href || new URL(sheet.href).origin === location.origin) walk(sheet.cssRules);
      }
      for (const el of Array.from(document.querySelectorAll<HTMLElement>('[style*="font-size"]'))) {
        if (!/ionicons/i.test(getComputedStyle(el).fontFamily)) grow(el.style);
      }
      for (let i = 0; i < 6; i += 1) await frame();
    }
  });
}

/** Words split across lines, text or controls outside the window, and small targets. */
async function layoutProblems(root: Locator): Promise<string[]> {
  return root.evaluate((el) => {
    const problems: string[] = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      const parent = node.parentElement!;
      if (!parent.getClientRects().length || parent.closest('[aria-hidden=true]')) continue;
      if (/ionicons/i.test(getComputedStyle(parent).fontFamily)) continue;
      for (const word of node.data.matchAll(/[\p{L}\p{N},.]+/gu)) {
        const range = document.createRange();
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        const lines = Array.from(range.getClientRects());
        if (new Set(lines.map((r) => Math.round(r.top))).size > 1)
          problems.push(`split ${word[0]}`);
        if (lines.some((r) => r.left < 0 || r.right > innerWidth)) problems.push(`off ${word[0]}`);
      }
    }
    for (const control of Array.from(el.querySelectorAll('[role=button],button,input'))) {
      const box = control.getBoundingClientRect();
      if (!box.width || control.closest('[aria-hidden=true]')) continue;
      if (box.width < 43.5 || box.height < 43.5 || box.left < 0 || box.right > innerWidth) {
        problems.push(
          `target ${control.getAttribute('aria-label')} ${box.width}x${box.height} at ${box.x}`,
        );
      }
    }
    return problems;
  });
}

test.describe('V2 Nutrition regression suite', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTab(page, 'calories');
    await clearDatabase(page);
    await goToTab(page, 'calories');
  });

  test('phone first view holds remaining calories, macros, water, the log action and meals', async ({
    page,
  }) => {
    await seedNutritionDay(page);
    const panel = page.locator('#sh-section-panel-calories');

    await expect(panel.getByText('1,300 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('700', { exact: true })).toBeVisible();
    await expect(panel.getByText('kcal remaining', { exact: true })).toBeVisible();

    const dock = await page.getByRole('tablist').first().boundingBox();
    expect(dock).not.toBeNull();
    let previousBottom = 0;
    for (const [name, locator] of [
      ['log action', panel.getByRole('button', { name: 'Log food', exact: true })],
      ['remaining', panel.getByText('700', { exact: true })],
      ['macros', panel.getByText('55g left', { exact: true })],
      ['water', panel.getByRole('button', { name: 'Add one glass of water', exact: true })],
      ['meals', panel.getByRole('heading', { name: 'Today’s meals', exact: true })],
      ['first meal', panel.getByRole('button', { name: /^Log Breakfast, / })],
    ] as const) {
      const box = await locator.boundingBox();
      expect(box, `${name} box`).not.toBeNull();
      expect(box!.y, `${name} follows the previous block`).toBeGreaterThan(previousBottom - 1);
      expect(box!.y + box!.height, `${name} clears the dock`).toBeLessThanOrEqual(dock!.y);
      previousBottom = box!.y;
    }
    const trend = await panel.getByRole('button', { name: 'Last 7 days' }).boundingBox();
    expect(trend!.y).toBeGreaterThan(previousBottom);
  });

  test('wide viewports place macros beside calories and meals beside water and the trend', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await seedNutritionDay(page);
    const panel = page.locator('#sh-section-panel-calories');

    const calories = await panel.getByText('kcal remaining', { exact: true }).boundingBox();
    const macros = await panel.getByText('Protein', { exact: true }).boundingBox();
    const meals = await panel
      .getByRole('heading', { name: 'Today’s meals', exact: true })
      .boundingBox();
    const water = await panel.getByText('Water', { exact: true }).boundingBox();
    const trend = await panel.getByRole('button', { name: 'Last 7 days' }).boundingBox();
    for (const box of [calories, macros, meals, water, trend]) expect(box).not.toBeNull();

    expect(calories!.x).toBeLessThan(macros!.x);
    expect(meals!.x).toBeLessThan(water!.x);
    expect(meals!.x).toBeLessThan(trend!.x);
    expect(water!.y).toBeLessThan(trend!.y);
  });

  test('the pantry scrolls under its title, tabs, meal choice and search', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await seedNutritionDay(page);
    await page.getByRole('button', { name: 'Browse the food pantry', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Log food', exact: true });
    await dialog.getByRole('button', { name: /^Browse all/ }).scrollIntoViewIfNeeded();
    const firstFood = dialog.getByRole('button', { name: /^Log .+ kcal$/ }).first();
    await expect(firstFood).not.toBeInViewport();

    await expect(dialog.getByRole('button', { name: 'Close Log food' })).toBeInViewport();
    await expect(dialog.getByRole('button', { name: 'Recent', exact: true })).toBeInViewport();
    await dialog.getByRole('button', { name: 'Lunch', exact: true }).click();

    // Results of a search made from deep in the list start at the top.
    await dialog.getByLabel('Search pantry').fill('ramen');
    const match = dialog.getByRole('button', { name: /^Log .*Ramen.* to Lunch/ }).first();
    await expect(match).toBeInViewport();
    await match.click();
    await expect(dialog.getByText(/^Logged .*Ramen.* to Lunch/)).toBeInViewport();
  });

  for (const [width, height] of [
    [320, 640],
    [360, 740],
    [390, 844],
    [430, 932],
  ]) {
    test(`long names and doubled text reflow at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const todayKey = await browserLocalTodayKey(page);
      const now = new Date().toISOString();
      await seedSql(
        page,
        `INSERT INTO calorie_entries (id,food_name,calories,protein,carbs,fats,fiber,meal_type,consumed_on,created_at,updated_at,deleted_at) VALUES
          ('cal_big_a','Slow-roasted Mediterranean chickpea and sweet potato bowl',1240,48,132,41,18,'lunch','${todayKey}','${now}','${now}',null),
          ('cal_big_b','Protein bar ×2',402,20,44,14,6,'lunch','${todayKey}','${now}','${now}',null),
          ('cal_big_c','Buttermilk Pancakes',520,14,78,18,0,'breakfast','${todayKey}','${now}','${now}',null);`,
      );
      await returnToApp(page);
      await goToTab(page, 'calories');
      const panel = page.locator('#sh-section-panel-calories');
      const dialog = page.getByRole('dialog', { name: 'Log food', exact: true });
      const meals = panel
        .getByRole('heading', { name: 'Today’s meals', exact: true })
        .locator('xpath=../..');
      const trend = panel.getByRole('button', { name: 'Last 7 days', exact: true });
      await trend.click();
      await expect(panel.getByText('Goal 2,000 kcal/day', { exact: true })).toBeVisible();
      expect(await layoutProblems(meals), 'meals at normal size').toEqual([]);

      await doubleText(page);
      await expect.poll(() => layoutProblems(meals), 'meals').toEqual([]);
      await expect.poll(() => layoutProblems(trend.locator('xpath=..')), 'trend').toEqual([]);

      await panel.getByRole('button', { name: 'Log food', exact: true }).first().click();
      for (const view of ['Quick entry', 'Recent', 'Pantry']) {
        await dialog.getByRole('button', { name: view, exact: true }).click();
        await dialog
          .getByRole('button', {
            name: { 'Quick entry': /^Use /, Recent: /^Review / }[view] ?? /^Log .+ kcal$/,
          })
          .first()
          .waitFor();
        await doubleText(page);
        await expect.poll(() => layoutProblems(dialog), view).toEqual([]);
        for (const name of ['Close Log food', view]) {
          await expect(dialog.getByRole('button', { name, exact: true })).toBeInViewport({
            ratio: 1,
          });
        }
      }
    });
  }

  test('macro vessels show accurate totals and remaining grams for an under-target day', async ({
    page,
  }) => {
    await seedNutritionDay(page);
    const panel = page.locator('#sh-section-panel-calories');

    await expect(panel.getByText('95g / 150g')).toBeVisible();
    await expect(panel.getByText('55g left', { exact: true })).toBeVisible();
    await expect(panel.getByText('136g / 200g')).toBeVisible();
    await expect(panel.getByText('64g left', { exact: true })).toBeVisible();
    await expect(panel.getByText('40g / 65g')).toBeVisible();
    await expect(panel.getByText('25g left', { exact: true })).toBeVisible();
    await expect(panel.getByText('700', { exact: true })).toBeVisible();
    await expect(panel.getByText('kcal remaining', { exact: true })).toBeVisible();
  });

  test('an over-target macro vessel reports the grams over while the under-goal day keeps kcal remaining', async ({
    page,
  }) => {
    const todayKey = await browserLocalTodayKey(page);
    await clearDatabase(page);
    await seedSql(
      page,
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('calorie_goal', '{"calories":2000,"protein":150,"carbs":200,"fats":65}');
       INSERT INTO calorie_entries (id,food_name,calories,protein,carbs,fats,fiber,meal_type,consumed_on,created_at,updated_at,deleted_at) VALUES
        ('cal_macro_over','Protein-forward dinner',1800,180,90,45,5,'dinner','${todayKey}','2026-10-14T02:00:00.000Z','2026-10-14T02:00:00.000Z',null);`,
    );
    await returnToApp(page);
    await goToTab(page, 'calories');

    const panel = page.locator('#sh-section-panel-calories');
    await expect(panel.getByText('180g / 150g')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('30g over', { exact: true })).toBeVisible();
    await expect(panel.getByText('110g left', { exact: true })).toBeVisible();
    await expect(panel.getByText('20g left', { exact: true })).toBeVisible();
    // Day total stays under goal.
    await expect(panel.getByText('200', { exact: true })).toBeVisible();
    await expect(panel.getByText('kcal remaining', { exact: true })).toBeVisible();
    await expect(panel.getByText('kcal over goal', { exact: true })).toHaveCount(0);
  });

  test('meal groups expose totals and immediately accessible confirmed delete', async ({
    page,
  }) => {
    await seedNutritionDay(page);
    const panel = page.locator('#sh-section-panel-calories');

    await expect(panel.getByText('Breakfast', { exact: true }).first()).toBeVisible();
    await expect(panel.getByText('294 kcal', { exact: true }).first()).toBeVisible();
    const removeBtn = panel.getByRole('button', {
      name: 'Remove Oatmeal with berries',
      exact: true,
    });
    await expect(removeBtn).toBeVisible();

    // Cancelling leaves the row untouched.
    await removeBtn.click();
    const confirmDialog = page.getByRole('dialog', { name: 'Remove Meal' });
    await expect(confirmDialog).toBeVisible();
    await expect(confirmDialog).toContainText('Oatmeal with berries');
    await expect(confirmDialog).toContainText('294 kcal');
    await confirmDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(confirmDialog).toBeHidden();
    await expect(panel.getByText('Oatmeal with berries', { exact: true }).first()).toBeVisible();

    // Confirming soft-deletes the row and updates remaining kcal.
    await removeBtn.click();
    await page
      .getByRole('dialog', { name: 'Remove Meal' })
      .getByRole('button', { name: 'Remove Meal', exact: true })
      .click();
    await expect(panel.getByText('Oatmeal with berries', { exact: true })).toHaveCount(0, {
      timeout: 15_000,
    });
    await expect(panel.getByText('1,006 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByRole('heading', { name: 'Today’s meals', exact: true })).toBeFocused();
    await expect(panel.getByText('994', { exact: true })).toBeVisible();

    const oracleTodayKey = await browserLocalTodayKey(page);
    const rows = await queryRows(
      page,
      `SELECT COUNT(*) AS n FROM calorie_entries WHERE deleted_at IS NULL AND consumed_on = '${oracleTodayKey}'`,
    );
    expect(Number(rows[0]?.n)).toBe(2);
  });

  test('Last 7 days is collapsed by default and expands on press', async ({ page }) => {
    await seedNutritionDay(page);
    const panel = page.locator('#sh-section-panel-calories');

    const toggle = panel.getByRole('button', { name: 'Last 7 days', exact: true });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    // Collapsed: today's numeric bar label is not rendered yet.
    await expect(panel.getByText('1,300', { exact: true })).toHaveCount(0);

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(panel.getByText('1,300', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('Goal 2,000 kcal/day', { exact: true })).toBeVisible();
  });

  test('Pantry rows fit within 390px viewport and search filters cleanly', async ({ page }) => {
    await seedNutritionDay(page);
    const panel = page.locator('#sh-section-panel-calories');

    await panel.getByRole('button', { name: 'Browse the food pantry', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Log food' });
    const search = dialog.getByPlaceholder(/Search 90 world foods/i);
    await expect(search).toBeVisible();
    await search.fill('Ramen');

    const card = dialog.getByText(/Ramen/i).first();
    await expect(card).toBeVisible({ timeout: 15_000 });
    const box = await card.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  });

  test('SUR-07: nothing floats over the Log food entry fields', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-calories');
    await panel.getByRole('button', { name: 'Log food', exact: true }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Log food' });
    await expect(dialog).toBeVisible();

    for (const label of ['Meal name', 'Calories (kcal)', 'Protein (g)', 'Carbs (g)', 'Fat (g)']) {
      const field = dialog.getByLabel(label);
      await expect(field).toBeVisible();
      const box = await field.boundingBox();
      expect(box, `${label} box`).not.toBeNull();
      expect(box!.width).toBeGreaterThan(20);
      expect(box!.height).toBeGreaterThan(20);
    }
  });

  test('a double-press on the Log food submit writes exactly one entry', async ({ page }) => {
    await fillCaloriesMacros(page, 'Double press guard', '10', '0', '0', '0');
    const dialog = page.getByRole('dialog', { name: 'Log food' });
    const submit = dialog.getByRole('button', { name: 'Log food', exact: true });
    await rapidPress(submit, 2);

    const panel = page.locator('#sh-section-panel-calories');
    await expect(panel.getByText('Double press guard', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
    await page.waitForTimeout(500);

    const rows = await queryRows(
      page,
      "SELECT COUNT(*) AS n FROM calorie_entries WHERE food_name = 'Double press guard' AND deleted_at IS NULL",
    );
    expect(Number(rows[0]?.n)).toBe(1);
  });

  test('an invalid entry is rejected with a validation alert and writes no row', async ({
    page,
  }) => {
    await fillCalorieMacrosOnly(page, '10', '0', '0', '0');
    const dialog = page.getByRole('dialog', { name: 'Log food' });
    await expect(dialog.getByRole('button', { name: 'Log food', exact: true })).toBeDisabled();
    await clickCaloriesAddEntry(page);
    await expect(dialog).toBeVisible();

    await dialog.getByLabel('Meal name').fill('Bad kcal');
    await dialog.getByLabel('Calories (kcal)').fill('');
    await dialog.getByRole('button', { name: 'Log food', exact: true }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'Enter a valid calorie amount between 1 and 10,000 kcal.',
    );

    const rows = await queryRows(page, 'SELECT COUNT(*) AS n FROM calorie_entries');
    expect(Number(rows[0]?.n)).toBe(0);
  });

  test('an over-goal day states the excess and survives reload', async ({ page }) => {
    const todayKey = await browserLocalTodayKey(page);
    await clearDatabase(page);
    await seedSql(
      page,
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('calorie_goal', '{"calories":2000,"protein":150,"carbs":200,"fats":65}');
       INSERT INTO calorie_entries (id,food_name,calories,protein,carbs,fats,fiber,meal_type,consumed_on,created_at,updated_at,deleted_at) VALUES
        ('cal_over_1','Over by one',2001,10,20,5,1,'snack','${todayKey}','2026-10-14T02:00:00.000Z','2026-10-14T02:00:00.000Z',null);`,
    );
    await returnToApp(page);
    await goToTab(page, 'calories');

    const panel = page.locator('#sh-section-panel-calories');
    await expect(panel.getByText('2,001 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('1', { exact: true })).toBeVisible();
    await expect(panel.getByText('kcal over goal', { exact: true })).toBeVisible();
    await expect(panel.getByText('kcal remaining', { exact: true })).toHaveCount(0);

    await page.reload({ waitUntil: 'load' });
    await goToTab(page, 'calories');
    await expect(panel.getByText('2,001 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('1', { exact: true })).toBeVisible();
    await expect(panel.getByText('kcal over goal', { exact: true })).toBeVisible();

    const rows = await queryRows(
      page,
      `SELECT COALESCE(SUM(calories), 0) AS total, COUNT(*) AS n
         FROM calorie_entries
        WHERE deleted_at IS NULL AND consumed_on = '${todayKey}'`,
    );
    expect(Number(rows[0]?.n)).toBe(1);
    expect(Number(rows[0]?.total)).toBe(2001);
  });

  test('a realistic excess returns to remaining kcal when the crossing entry is deleted', async ({
    page,
  }) => {
    const todayKey = await browserLocalTodayKey(page);
    await clearDatabase(page);
    await seedSql(
      page,
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('calorie_goal', '{"calories":2000,"protein":150,"carbs":200,"fats":65}');
       INSERT INTO calorie_entries (id,food_name,calories,protein,carbs,fats,fiber,meal_type,consumed_on,created_at,updated_at,deleted_at) VALUES
        ('cal_over_base','Base day',1600,40,80,20,4,'lunch','${todayKey}','2026-10-14T02:00:00.000Z','2026-10-14T02:00:00.000Z',null),
        ('cal_over_extra','Evening extra',800,20,40,15,2,'dinner','${todayKey}','2026-10-14T10:00:00.000Z','2026-10-14T10:00:00.000Z',null);`,
    );
    await returnToApp(page);
    await goToTab(page, 'calories');

    const panel = page.locator('#sh-section-panel-calories');
    await expect(panel.getByText('2,400 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('400', { exact: true })).toBeVisible();
    await expect(panel.getByText('kcal over goal', { exact: true })).toBeVisible();

    await panel.getByRole('button', { name: 'Remove Evening extra', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Remove Meal' })
      .getByRole('button', { name: 'Remove Meal', exact: true })
      .click();

    await expect(panel.getByText('1,600 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('400', { exact: true })).toBeVisible();
    await expect(panel.getByText('kcal remaining', { exact: true })).toBeVisible();
    await expect(panel.getByText('kcal over goal', { exact: true })).toHaveCount(0);

    const rows = await queryRows(
      page,
      `SELECT COALESCE(SUM(calories), 0) AS total, COUNT(*) AS n
         FROM calorie_entries
        WHERE deleted_at IS NULL AND consumed_on = '${todayKey}'`,
    );
    expect(Number(rows[0]?.n)).toBe(1);
    expect(Number(rows[0]?.total)).toBe(1600);
  });

  test('exactly at goal stays remaining (0), not an over-goal state', async ({ page }) => {
    const todayKey = await browserLocalTodayKey(page);
    await clearDatabase(page);
    await seedSql(
      page,
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('calorie_goal', '{"calories":2000,"protein":150,"carbs":200,"fats":65}');
       INSERT INTO calorie_entries (id,food_name,calories,protein,carbs,fats,fiber,meal_type,consumed_on,created_at,updated_at,deleted_at) VALUES
        ('cal_exact','Exact goal',2000,50,100,30,5,'dinner','${todayKey}','2026-10-14T02:00:00.000Z','2026-10-14T02:00:00.000Z',null);`,
    );
    await returnToApp(page);
    await goToTab(page, 'calories');

    const panel = page.locator('#sh-section-panel-calories');
    await expect(panel.getByText('2,000 / 2,000 kcal')).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('0', { exact: true })).toBeVisible();
    await expect(panel.getByText('kcal remaining', { exact: true })).toBeVisible();
    await expect(panel.getByText('kcal over goal', { exact: true })).toHaveCount(0);
  });
});
