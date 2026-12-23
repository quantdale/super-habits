import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { advanceToNextDay, installClock } from './helpers/clock';
import { expectRows } from './helpers/oracles';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function dismissMilestoneIfOpen(page: Page) {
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

/** Opens V2 HabitGardenScreen's New Habit dialog from the header action. */
async function openAddHabitModal(page: Page) {
  const panel = page.locator('#sh-section-panel-habits');
  await expect(panel.getByText('Habits', { exact: true }).first()).toBeVisible({ timeout: 15_000 });
  const nameField = page.getByLabel('Habit name');
  for (let attempt = 0; attempt < 3; attempt++) {
    await panel.getByRole('button', { name: 'New Habit', exact: true }).first().click();
    try {
      await nameField.waitFor({ state: 'visible', timeout: 8_000 });
      return;
    } catch {
      /* retry */
    }
  }
  throw new Error('Add-habit modal did not open (Habit name field never visible)');
}

async function createHabit(page: Page, name: string, target = 1) {
  await openAddHabitModal(page);
  const dialog = page.getByRole('dialog', { name: 'New Habit' });
  await dialog.getByLabel('Habit name').fill(name);
  await dialog.getByLabel('Daily target value').fill(String(target));
  await dialog.getByRole('button', { name: 'Create Habit', exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 10_000 });
  await expect(
    page.locator('#sh-section-panel-habits').getByText(name, { exact: true }).first(),
  ).toBeVisible({ timeout: 15_000 });
}

function habitDetailsButton(page: Page, name: string) {
  return page
    .locator('#sh-section-panel-habits')
    .getByRole('button', { name: new RegExp(`^Open ${escapeRegExp(name)} details\\.`) })
    .first();
}

async function openHabitDetails(page: Page, name: string) {
  await habitDetailsButton(page, name).click();
  await expect(page.getByRole('dialog', { name })).toBeVisible({ timeout: 10_000 });
}

test.describe('Habits', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'habits');
    await clearDatabase(page);
    await goToTab(page, 'habits');
    await expect(
      page.locator('#sh-section-panel-habits').getByText('Habits', { exact: true }).first(),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('habit editor primary action stays inside the dialog viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openAddHabitModal(page);
    const dialog = page.getByRole('dialog', { name: 'New Habit' });
    const create = dialog.getByRole('button', { name: 'Create Habit', exact: true });
    await create.scrollIntoViewIfNeeded();
    await expect(create).toBeVisible();
    const box = await create.boundingBox();
    const viewport = page.viewportSize();
    expect(box, 'Create Habit box').not.toBeNull();
    expect(viewport, 'viewport').not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport!.height);
    await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
  });

  test('a long habit editor keeps its title, Close and actions on screen while it scrolls', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openAddHabitModal(page);
    const dialog = page.getByRole('dialog', { name: 'New Habit' });
    await dialog.getByRole('button', { name: 'Show more options', exact: true }).click();
    const lastChoice = dialog.getByRole('button', { name: 'Select Leaf icon', exact: true });
    await expect(lastChoice).not.toBeInViewport({ ratio: 1 });
    await lastChoice.scrollIntoViewIfNeeded();
    await expect(lastChoice).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByLabel('Habit name')).not.toBeInViewport();
    await expect(dialog.getByRole('heading', { name: 'New Habit' })).toBeInViewport({ ratio: 1 });
    for (const name of ['Close new habit modal', 'Cancel', 'Create Habit']) {
      await expect(dialog.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
    }
  });

  test('editing replaces the habit details, then focus returns step by step', async ({ page }) => {
    await createHabit(page, 'Stretch', 1);
    const row = habitDetailsButton(page, 'Stretch');
    await row.focus();
    await page.keyboard.press('Enter');
    const detail = page.getByRole('dialog', { name: 'Stretch' });
    await detail.getByRole('button', { name: 'Edit', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Habit' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(detail).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(row).toBeFocused();
  });

  test('creating a habit via keyboard Tab + Enter persists across reload', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openAddHabitModal(page);
    const editor = page.getByRole('dialog', { name: 'New Habit' });
    const create = editor.getByRole('button', { name: 'Create Habit', exact: true });

    const name = editor.getByLabel('Habit name');
    await name.fill('Keyboard created habit');
    await editor.getByLabel('Daily target value').fill('1');
    await name.focus();
    let reachedCreate = false;
    for (let step = 0; step < 40; step += 1) {
      await page.keyboard.press('Tab');
      reachedCreate = await create.evaluate(
        (element) => element === document.activeElement || element.contains(document.activeElement),
      );
      if (reachedCreate) break;
    }
    expect(reachedCreate, 'Create Habit is reachable from the name field by Tab').toBe(true);
    await page.keyboard.press('Enter');
    await expect(editor).toBeHidden({ timeout: 10_000 });
    const details = habitDetailsButton(page, 'Keyboard created habit');
    await expect(details).toBeVisible();

    await page.reload({ waitUntil: 'load' });
    await goToTab(page, 'habits');
    await expect(details).toBeVisible();
    const rows = await queryRows(
      page,
      "SELECT COUNT(*) AS n FROM habits WHERE deleted_at IS NULL AND name = 'Keyboard created habit'",
    );
    expect(Number(rows[0]?.n)).toBe(1);
  });

  test('shows empty state when no habits exist', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-habits');
    await expect(panel.getByText('Start your first daily habit', { exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'New Habit', exact: true })).toBeVisible();
  });

  test('does not add habit with empty name', async ({ page }) => {
    await openAddHabitModal(page);
    const editor = page.getByRole('dialog', { name: 'New Habit' });
    const create = editor.getByRole('button', { name: 'Create Habit', exact: true });
    await expect(create).toBeDisabled();
    await create.click({ force: true });
    await expect(editor).toBeVisible();
    // Negative oracle: no habit row was written by the rejected submit.
    const rows = await queryRows(page, 'SELECT COUNT(*) AS n FROM habits WHERE deleted_at IS NULL');
    expect(Number(rows[0]?.n)).toBe(0);
  });

  test('adds a new habit', async ({ page }) => {
    await createHabit(page, 'Morning run', 1);
    const rows = await queryRows(
      page,
      "SELECT name, target_per_day FROM habits WHERE deleted_at IS NULL AND name = 'Morning run'",
    );
    expect(rows).toEqual([{ name: 'Morning run', target_per_day: 1 }]);
  });

  test('opens accessible progress insights for the exact habit', async ({ page }) => {
    await createHabit(page, 'Read progress', 1);
    await openHabitDetails(page, 'Read progress');
    const dialog = page.getByRole('dialog', { name: 'Read progress' });
    await expect(dialog.getByText('STREAK', { exact: true })).toBeVisible();
    await expect(dialog.getByText('0d', { exact: true })).toBeVisible();
    await expect(dialog.getByText('0/1', { exact: true })).toBeVisible();
    await expect(dialog.getByText('0/21', { exact: true })).toBeVisible();
    await expect(dialog.getByText('LAST 21 DAYS', { exact: true })).toBeVisible();
    await expect(dialog.getByText('0% consistency', { exact: true })).toBeVisible();
  });

  test('increments habit completion', async ({ page }) => {
    await createHabit(page, 'Meditate', 1);
    const card = habitDetailsButton(page, 'Meditate').locator('..');
    await card.getByRole('button', { name: /^Check in: / }).click();
    await dismissMilestoneIfOpen(page);
    await expect(card.getByRole('button', { name: /^Completed: / })).toBeVisible({
      timeout: 15_000,
    });
    await expect(habitDetailsButton(page, 'Meditate')).toHaveAttribute(
      'aria-label',
      /^Open Meditate details\. 1 of 1\b/,
    );
    await expectRows(page, 'SELECT count FROM habit_completions', [{ count: 1 }]);
  });

  test('habit persists after reload', async ({ page }) => {
    await createHabit(page, 'Drink water', 8);

    await page.reload();
    await page.waitForLoadState('load');
    await goToTab(page, 'habits');
    await expect(
      page.locator('#sh-section-panel-habits').getByText('Drink water', { exact: true }).first(),
    ).toBeVisible();
  });

  test('editing a habit changes its target and days from today and keeps the check-in', async ({
    page,
  }) => {
    await createHabit(page, 'Raed a book', 1);
    const card = habitDetailsButton(page, 'Raed a book').locator('..');
    await card.getByRole('button', { name: /^Check in: / }).click();
    // The only habit due completes the day, so the milestone always opens.
    await page.getByRole('button', { name: 'Celebrate', exact: true }).click();
    await expect(card.getByRole('button', { name: /^Completed: / })).toBeVisible();

    await openHabitDetails(page, 'Raed a book');
    await page
      .getByRole('dialog', { name: 'Raed a book' })
      .getByRole('button', { name: 'Edit', exact: true })
      .click();
    const editor = page.getByRole('dialog', { name: 'Edit Habit' });
    await expect(editor.getByLabel('Habit name')).toHaveValue('Raed a book');
    await editor.getByLabel('Habit name').fill('Read a book');
    await editor.getByLabel('Daily target value').fill('3');
    await editor.getByLabel('Unit label').fill('chapters');
    await editor.getByRole('button', { name: 'Show more options', exact: true }).click();
    await editor.getByRole('button', { name: 'Evening', exact: true }).click();
    await editor.getByRole('button', { name: 'Save Changes', exact: true }).click();
    await expect(editor).toBeHidden({ timeout: 10_000 });

    const detail = page.getByRole('dialog', { name: 'Read a book' });
    await expect(detail.getByText('1/3', { exact: true })).toBeVisible({ timeout: 10_000 });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expectRows(
      page,
      `SELECT name, target_per_day, unit, category,
         (SELECT count FROM habit_completions WHERE habit_id = habits.id) AS count
       FROM habits WHERE deleted_at IS NULL`,
      [{ name: 'Read a book', target_per_day: 3, unit: 'chapters', category: 'evening', count: 1 }],
    );
  });

  test('the 3D monument opens on demand, closes on Escape and returns focus', async ({ page }) => {
    await createHabit(page, 'Meditate', 1);
    const panel = page.locator('#sh-section-panel-habits');
    await expect(habitDetailsButton(page, 'Meditate')).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);

    const opener = panel.getByRole('button', { name: /^View today’s monument in 3D/ });
    await opener.click();
    const dialog = page.getByRole('dialog', { name: 'Today’s monument' });
    await expect(dialog.getByRole('button', { name: 'Camera angle Aerial' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Open Almanac' })).toBeVisible();
    await expect(dialog.locator('canvas')).toHaveCount(1, { timeout: 15_000 });

    // The full inspector is a named dialog, and focus starts on a real control.
    await dialog.getByRole('button', { name: /^Inspect/ }).click();
    const inspector = page.getByRole('dialog', { name: / in 3D$/ });
    await expect(inspector.getByRole('button', { name: 'Close monument inspector' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await opener.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test('deletes a habit from detail inspector after web confirmation', async ({ page }) => {
    await createHabit(page, 'Delete this habit', 1);
    await openHabitDetails(page, 'Delete this habit');
    await page
      .getByRole('dialog', { name: 'Delete this habit' })
      .getByRole('button', { name: 'Remove', exact: true })
      .click();
    const confirmDialog = page.getByRole('dialog', { name: 'Remove Habit' });
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole('button', { name: 'Remove Habit', exact: true }).click();
    await expect(confirmDialog).toBeHidden({ timeout: 10_000 });
    await expect(
      page.locator('#sh-section-panel-habits').getByText('Delete this habit', { exact: true }),
    ).toHaveCount(0);
    await expectRows(
      page,
      "SELECT deleted_at IS NOT NULL AS deleted FROM habits WHERE name = 'Delete this habit'",
      [{ deleted: 1 }],
    );
  });
});

test.describe('Scheduled habits', () => {
  test.beforeEach(async ({ page }) => {
    await installClock(page, '2026-08-10T12:00:00');
    await goToTab(page, 'habits');
    await clearDatabase(page);
    await goToTab(page, 'habits');
    await expect(
      page.locator('#sh-section-panel-habits').getByText('Habits', { exact: true }).first(),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('treats M/W/F habit off-days as neutral rest days and restores check-in on scheduled days', async ({
    page,
  }) => {
    await runSql(
      page,
      `INSERT INTO habits
         (id, name, target_per_day, category, icon, color, status, rule_history, created_at, updated_at, deleted_at)
       VALUES
         ('habit_mwf_gym', 'Gym', 1, 'morning', 'fitness-center', '#1F7D4E', 'active',
          '[{"effective_from_date":"2026-08-01","weekdays":[1,3,5],"target_per_day":1}]',
          '2026-08-01T08:00:00.000Z', '2026-08-01T08:00:00.000Z', NULL);`,
    );
    await returnToApp(page);
    await goToTab(page, 'habits');
    const panel = page.locator('#sh-section-panel-habits');

    // Monday 2026-08-10: scheduled and due today.
    await expect(panel.getByText(/Mon \/ Wed \/ Fri/)).toBeVisible();
    const gymCard = () => habitDetailsButton(page, 'Gym').locator('..');
    await expect(gymCard().getByRole('button', { name: /^Check in: / })).toBeVisible();

    // Tuesday 2026-08-11: neutral rest day, excluded from today's due count.
    await advanceToNextDay(page);
    await expect(panel.getByRole('button', { name: 'All (0)', exact: true })).toBeVisible();
    await expect(panel.getByText('Resting today (1)', { exact: true })).toBeVisible();
    await expect(panel.getByText('Scheduled rest day', { exact: true })).toBeVisible();
    await expect(gymCard().getByRole('button', { name: /^Check in: / })).toHaveCount(0);

    // Wednesday 2026-08-12: scheduled again and checkable.
    await advanceToNextDay(page);
    await expect(panel.getByRole('button', { name: 'All (1)', exact: true })).toBeVisible();
    const checkIn = gymCard().getByRole('button', { name: /^Check in: / });
    await expect(checkIn).toBeVisible();
    await checkIn.click();
    await dismissMilestoneIfOpen(page);
    await expect(gymCard().getByRole('button', { name: /^Completed: / })).toBeVisible({
      timeout: 10_000,
    });
    await expectRows(
      page,
      "SELECT date_key, count FROM habit_completions WHERE habit_id = 'habit_mwf_gym'",
      [{ date_key: '2026-08-12', count: 1 }],
    );
  });

  test('effective-dated target history keeps a prior completed date complete after target rises', async ({
    page,
  }) => {
    await runSql(
      page,
      `INSERT INTO habits
         (id, name, target_per_day, category, icon, color, status, rule_history, created_at, updated_at, deleted_at)
       VALUES
         ('habit_target_hist', 'Read target history', 2, 'evening', 'menu-book', '#6F52D9', 'active',
          '[{"effective_from_date":"2026-08-10","weekdays":[1,2,3,4,5,6,7],"target_per_day":1},{"effective_from_date":"2026-08-11","weekdays":[1,2,3,4,5,6,7],"target_per_day":2}]',
          '2026-08-10T01:00:00.000Z', '2026-08-10T01:00:00.000Z', NULL);`,
    );
    await returnToApp(page);
    await goToTab(page, 'habits');
    const card = () => habitDetailsButton(page, 'Read target history').locator('..');

    // Aug 10: effective target is 1 -> binary check-in completes the day.
    await card()
      .getByRole('button', { name: /^Check in: / })
      .click();
    await dismissMilestoneIfOpen(page);
    await expect(card().getByRole('button', { name: /^Completed: / })).toBeVisible({
      timeout: 10_000,
    });

    // Aug 11: effective target rises to 2 while Aug 10 remains complete (streak = 1d).
    await advanceToNextDay(page);
    await expect(card().getByRole('button', { name: /^\+1 \(0\/2\) / })).toBeVisible();
    await expect(habitDetailsButton(page, 'Read target history')).toHaveAttribute(
      'aria-label',
      /^Open Read target history details\. 0 of 2\b.*1 day streak$/,
    );

    await expectRows(page, "SELECT count FROM habit_completions WHERE date_key = '2026-08-10'", [
      { count: 1 },
    ]);
    await expectRows(
      page,
      "SELECT rule_history FROM habits WHERE name = 'Read target history'",
      (rows) => {
        expect(rows).toHaveLength(1);
        const history = JSON.parse(String(rows[0].rule_history)) as {
          effective_from_date: string;
          target_per_day: number;
        }[];
        expect(history).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ effective_from_date: '2026-08-10', target_per_day: 1 }),
            expect.objectContaining({ effective_from_date: '2026-08-11', target_per_day: 2 }),
          ]),
        );
      },
    );
  });
});
