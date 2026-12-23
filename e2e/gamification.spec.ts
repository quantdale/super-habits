import { expect, test, type Page } from './fixtures';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp, runSql } from './helpers/dbHarness';
import { goToTab, hardReload, waitForDb } from './helpers/navigation';
import { switchSection } from './helpers/oracles';
import { openSettingsScreen } from './helpers/commandObservation';

/**
 * The reward loop end to end: a real check-off must pay XP, complete the day,
 * celebrate once, and be visible on Today and Passport (`TrophyVaultScreen`).
 *
 * XP amounts are asserted exactly (10 base + 25 complete day = 35) because the
 * curve is the contract: a silent change to the balance should fail loudly.
 */

const HABIT = 'Morning run';

async function openAddHabitModal(page: Page) {
  const panel = page.locator('#sh-section-panel-habits');
  const nameField = page.getByLabel('Habit name');
  for (let attempt = 0; attempt < 3; attempt++) {
    await panel.getByRole('button', { name: 'New Habit', exact: true }).click({ force: true });
    try {
      await nameField.waitFor({ state: 'visible', timeout: 8_000 });
      return;
    } catch {
      /* retry */
    }
  }
  throw new Error('Add-habit modal did not open (Habit name field never visible)');
}

async function createDailyHabit(page: Page, name: string, target = '1') {
  await openAddHabitModal(page);
  const dialog = page.getByRole('dialog', { name: 'New Habit' });
  await dialog.getByLabel('Habit name').fill(name);
  await dialog.getByLabel('Daily target value').fill(target);
  await dialog.getByRole('button', { name: 'Create Habit', exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 10_000 });
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible({ timeout: 10_000 });
}

async function dismissMilestoneIfOpen(page: Page) {
  for (const label of ['Celebrate', 'Celebrate & Continue', 'Continue', 'Keep the streak going']) {
    const btn = page.getByRole('button', { name: label, exact: true }).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click({ force: true });
      await btn.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => undefined);
    }
  }
}

test.describe('Gamification', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'habits');
    await clearDatabase(page);
    await goToTab(page, 'habits');
  });

  test('a habit check-off pays XP, completes the day, and celebrates', async ({ page }) => {
    await createDailyHabit(page, HABIT, '1');

    // Before check-off: Passport starts at 0 XP.
    await switchSection(page, 'momentum');
    const passport = page.locator('#sh-section-panel-momentum');
    await expect(passport.getByText('LEVEL 1 • 0 XP', { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    await switchSection(page, 'habits');
    await page
      .locator('#sh-section-panel-habits')
      .getByRole('button', { name: /^Check in: / })
      .first()
      .click();

    // One habit is the whole day here, so checking in earns the full celebration.
    const celebration = page.getByText('All done today!', { exact: true });
    await expect(celebration).toBeVisible({ timeout: 10_000 });
    await dismissMilestoneIfOpen(page);
    await expect(celebration).toBeHidden({ timeout: 10_000 });

    // Open Passport to verify the exact Level/XP curve contract (10 + 25 = 35 XP).
    await switchSection(page, 'momentum');
    await expect(passport.getByText('LEVEL 1 • 35 XP', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(passport.getByText('15 XP to level 2', { exact: true })).toBeVisible();
    await expect(passport.getByLabel('1 active day in the last week')).toBeVisible();

    // Today's 7-day rhythm strip reflects the same durable XP curve (35 / 50 XP).
    await switchSection(page, 'overview');
    await page
      .locator('#sh-section-panel-overview')
      .getByLabel('Toggle daily energy and 7-day rhythm', { exact: true })
      .click();
    await expect(page.getByText('35 / 50 XP to next level', { exact: true })).toBeVisible({
      timeout: 10_000,
    });

    // The reward is durable: reopening the app keeps the award.
    await hardReload(page);
    await goToTab(page, 'momentum');
    await expect(passport.getByText('LEVEL 1 • 35 XP', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    const xpRows = await queryRows(
      page,
      `SELECT COALESCE(SUM(xp), 0) AS total FROM gamification_events`,
    );
    expect(xpRows).toEqual([{ total: 35 }]);
    await returnToApp(page);
  });

  test('Habits never takes over the screen while work is left, and the day celebrates once', async ({
    page,
  }) => {
    const at = '2026-01-01T00:00:00Z';
    await runSql(
      page,
      `INSERT INTO habits (id,name,target_per_day,category,icon,color,created_at,updated_at) VALUES
         ${[1, 2, 3, 4].map((n) => `('habit_quiet_${n}','Quiet ${n}',1,'anytime','spa','#10B981','${at}','${at}')`).join(',')};
       INSERT INTO todos (id,title,completed,priority,sort_order,created_at,updated_at)
         VALUES ('todo_quiet','Water plants',0,'normal',1,'${at}','${at}');`,
    );
    await returnToApp(page);
    await switchSection(page, 'habits');
    const habits = page.locator('#sh-section-panel-habits');
    const checkIn = async (n: number) => {
      await habits.getByRole('button', { name: new RegExp(`^Check in: Quiet ${n}`) }).click();
      await expect(habits.getByRole('button', { name: `Completed: Quiet ${n}` })).toBeVisible();
    };

    // The third of four habits collects the monument, with a habit and a task still open.
    await checkIn(1);
    await checkIn(2);
    await checkIn(3);
    await expect(page.getByText('Monument Complete & Collected!', { exact: true })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await checkIn(4);
    await expect(page.getByText('All habits done!', { exact: true })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Finishing the day celebrates it; undoing and redoing a habit elsewhere does not repeat it.
    await switchSection(page, 'overview');
    await page.getByRole('checkbox', { name: 'Complete Water plants' }).click();
    const celebration = page.getByRole('dialog');
    await expect(celebration.getByText('All done today!', { exact: true })).toBeVisible();
    await celebration.getByRole('button', { name: 'Celebrate', exact: true }).click();
    await switchSection(page, 'habits');
    await habits.getByRole('button', { name: /^Undo check-in for Quiet 4/ }).click();
    await checkIn(4);
    await expect(page.getByText('All done today!', { exact: true })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Neither does a reload.
    await habits.getByRole('button', { name: /^Undo check-in for Quiet 4/ }).click();
    await expect(habits.getByRole('button', { name: /^Check in: Quiet 4/ })).toBeVisible();
    await hardReload(page);
    await switchSection(page, 'habits');
    await checkIn(4);
    await expect(page.getByText('All done today!', { exact: true })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('raising the target of a finished habit makes it unfinished again', async ({ page }) => {
    const at = '2026-01-01T00:00:00Z';
    await runSql(
      page,
      `INSERT INTO habits (id,name,target_per_day,category,icon,color,created_at,updated_at) VALUES
         ('habit_read','Read',1,'anytime','spa','#10B981','${at}','${at}'),
         ('habit_walk','Walk',1,'anytime','spa','#10B981','${at}','${at}');`,
    );
    await returnToApp(page);
    await switchSection(page, 'habits');
    const habits = page.locator('#sh-section-panel-habits');
    await habits.getByRole('button', { name: /^Check in: Read/ }).click();
    await habits.getByRole('button', { name: /^Open Read details/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: /^Edit/ }).click();
    const target = page.getByLabel('Daily target value');
    await target.fill('2');
    await page.getByRole('button', { name: /^Save/ }).click();
    await expect(target).toBeHidden();
    if (await page.getByRole('dialog').count()) await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await habits.getByRole('button', { name: /^Check in: Walk/ }).click();
    await expect(habits.getByRole('button', { name: 'Completed: Walk' })).toBeVisible();
    await expect(page.getByText('All done today!', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await habits.getByRole('button', { name: '+1 (1/2) Read', exact: true }).click();
    await expect(page.getByRole('dialog').getByText('All done today!')).toBeVisible();
  });

  test('a plant that matures shares the one celebration of the day', async ({ page }) => {
    const at = '2026-01-01T00:00:00Z';
    const old = Array.from(
      { length: 19 },
      (_, n) => `('todo_old_${n}','Old ${n}',1,'${at}','normal',${n + 2},'${at}','${at}')`,
    );
    await runSql(
      page,
      `INSERT INTO todos (id,title,completed,completed_at,priority,sort_order,created_at,updated_at)
         VALUES ${old.join(',')},('todo_last','Last one',0,NULL,'normal',1,'${at}','${at}');`,
    );
    await returnToApp(page);
    await switchSection(page, 'todos');
    const tasks = page.locator('#sh-section-panel-todos');
    const complete = tasks.getByRole('checkbox', { name: 'Complete Last one' });
    await complete.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText(/ Matured!$/)).toBeVisible();
    await dialog.getByRole('button', { name: 'Admire Conservatory' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await tasks.getByRole('button', { name: /^Completed/ }).click();
    await tasks.getByRole('checkbox', { name: 'Reopen Last one' }).click();
    await tasks.getByRole('button', { name: /^Open/ }).first().click();
    await complete.click();
    await expect(page.getByText(/ Matured!$/)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('a replay of the same check-off never pays twice', async ({ page }) => {
    await createDailyHabit(page, HABIT, '1');

    const habitsPanel = page.locator('#sh-section-panel-habits');
    await habitsPanel
      .getByRole('button', { name: /^Check in: / })
      .first()
      .click();
    await expect(page.getByText('All done today!', { exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await dismissMilestoneIfOpen(page);

    // Undo then check in again: the day-habit pair is already paid.
    await habitsPanel
      .getByRole('button', { name: /^Undo check-in for / })
      .first()
      .click();
    await expect(habitsPanel.getByRole('button', { name: /^Check in: / }).first()).toBeVisible({
      timeout: 10_000,
    });
    await habitsPanel
      .getByRole('button', { name: /^Check in: / })
      .first()
      .click();
    await expect(page.getByText('All done today!', { exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await dismissMilestoneIfOpen(page);

    await switchSection(page, 'momentum');
    const passport = page.locator('#sh-section-panel-momentum');
    await expect(passport.getByText('LEVEL 1 • 35 XP', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    const xpRows = await queryRows(
      page,
      `SELECT COALESCE(SUM(xp), 0) AS total FROM gamification_events`,
    );
    expect(xpRows).toEqual([{ total: 35 }]);
    await returnToApp(page);
  });

  test('opens Passport from Today in one step', async ({ page }) => {
    await createDailyHabit(page, HABIT, '1');
    await switchSection(page, 'overview');

    // Today no longer repeats the shell's own Passport control.
    await page
      .getByRole('tablist', { name: 'Section tabs' })
      .getByRole('tab', { name: 'Passport', exact: true })
      .click();

    const passport = page.locator('#sh-section-panel-momentum');
    await expect(passport.getByText('Passport', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(passport.getByText(/^LEVEL 1 • \d+ XP$/)).toBeVisible();
    await expect(passport.getByText(/^Best \d+ days?$/)).toBeVisible();
    await expect(passport.getByText('Streak protection')).toHaveCount(0);

    // Direct 1-tap navigation returns to Today without modal dismissal.
    await page
      .getByRole('tablist', { name: 'Section tabs' })
      .getByRole('tab', { name: 'Today', exact: true })
      .click();
    await expect(
      page
        .getByRole('tablist', { name: 'Section tabs' })
        .getByRole('tab', { name: 'Today', exact: true }),
    ).toHaveAttribute('aria-selected', 'true');
  });

  test('demo data shows its streak, level and XP at once, as it does after a reload', async ({
    page,
  }) => {
    await switchSection(page, 'overview');
    await page.getByRole('button', { name: 'Try a Demo Day', exact: true }).click();
    await page.getByRole('button', { name: 'Load Demo', exact: true }).click();

    const passport = page.locator('#sh-section-panel-momentum');
    const summary = passport.getByText(/^LEVEL \d+ • [1-9]\d* XP$/);
    await switchSection(page, 'momentum');
    await expect(summary).toBeVisible({ timeout: 20_000 });
    await expect(passport.getByText(/^[1-9]\d* day streak$/)).toBeVisible();
    const shown = await summary.textContent();

    await hardReload(page);
    await switchSection(page, 'momentum');
    await expect(summary).toHaveText(shown!);
  });

  test('reward feedback preferences persist across reloads', async ({ page }) => {
    await openSettingsScreen(page);

    const sounds = page.getByRole('switch', { name: 'Reward sounds', exact: true });
    await sounds.scrollIntoViewIfNeeded();
    await expect(sounds).toHaveAttribute('aria-checked', 'true');
    await sounds.click();
    await expect(sounds).toHaveAttribute('aria-checked', 'false');
    await expect(page.getByText('All reward sounds are off.')).toBeVisible();

    await hardReload(page);
    await openSettingsScreen(page);
    await expect(page.getByText('All reward sounds are off.')).toBeVisible();
  });

  /**
   * The preference has to be *loaded on launch*, not only when Settings →
   * Accessibility mounts. The first reward of a session is usually a habit
   * check-off, which never opens Settings: while hydration only happened in
   * the settings hook, that check-off still vibrated with the in-memory
   * defaults and the stored "off" applied only after a settings visit.
   */
  test('a stored haptics-off choice applies to the first reward after a reload', async ({
    page,
  }) => {
    // Count vibrations from the launch onward: `addInitScript` re-runs on every
    // navigation, so the counter is fresh when the post-reload check-off lands.
    await page.addInitScript(() => {
      const state = { vibrations: 0 };
      Object.defineProperty(window, '__rewardVibrations', { configurable: true, value: state });
      Object.defineProperty(navigator, 'vibrate', {
        configurable: true,
        value: () => {
          state.vibrations += 1;
          return true;
        },
      });
    });

    await createDailyHabit(page, HABIT, '1');

    await openSettingsScreen(page);
    const haptics = page.getByRole('switch', { name: 'Haptics', exact: true });
    await haptics.scrollIntoViewIfNeeded();
    await expect(haptics).toHaveAttribute('aria-checked', 'true');
    await haptics.click();
    await expect(haptics).toHaveAttribute('aria-checked', 'false');
    await expect(
      page.getByText('Vibration feedback is off. Rewards are visual only.'),
    ).toBeVisible();
    // Close Settings before reloading so `#settings` does not re-open on launch.
    await page.getByRole('button', { name: 'Close settings', exact: true }).click();
    await expect(page.locator('#sh-section-panel-settings')).toBeHidden({ timeout: 10_000 });

    // A genuinely fresh launch: an explicit reload throws away every module's
    // in-memory state, so the reward below can only be silent if the stored
    // choice was loaded at launch.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForDb(page, 15_000);
    await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible({
      timeout: 15_000,
    });

    // The reward WITHOUT visiting Settings in this launch.
    await switchSection(page, 'habits');
    await page
      .locator('#sh-section-panel-habits')
      .getByRole('button', { name: /^Check in: / })
      .first()
      .click();
    await expect(page.getByText('All done today!', { exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await dismissMilestoneIfOpen(page);

    // Synchronize on the async gamification award landing in Passport so a zero
    // reading below means "the reward fired silently", not "it has not fired yet".
    await switchSection(page, 'momentum');
    await expect(
      page.locator('#sh-section-panel-momentum').getByText('LEVEL 1 • 35 XP', { exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { __rewardVibrations: { vibrations: number } }).__rewardVibrations
            .vibrations,
      ),
    ).toBe(0);
  });
});
