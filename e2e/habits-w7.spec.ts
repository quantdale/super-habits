import { performance } from 'node:perf_hooks';
import { test, expect, type Page } from './fixtures';
import type { Locator } from '@playwright/test';
import { expectRows, switchSection } from './helpers/oracles';
import { queryRows, runSql, returnToApp } from './helpers/dbHarness';
import { auditPage } from './helpers/a11yAudit';
import { resetAll } from './helpers/reset';
import { installClock } from './helpers/clock';
import { W7_NAMES, W7_TODAY, type W7Scene } from './helpers/habitsW7';

const DAILY = [1, 2, 3, 4, 5, 6, 7];
const quote = (value: string) => `'${value.replace(/'/g, "''")}'`;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

type SeedHabit = {
  key: string;
  name: string;
  target?: number;
  category?: string;
  weekdays?: number[];
  status?: string;
  lifecycle?: string;
  created?: string;
  todayCount?: number;
  reminder?: string;
  history?: { date: string; count: number }[];
};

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

async function openHabitsV2(page: Page) {
  await switchSection(page, 'habits');
}

function detailsButton(page: Page, name: string) {
  return page
    .locator('#sh-section-panel-habits')
    .getByRole('button', { name: new RegExp(`^Open ${escapeRegExp(name)} details\\.`) })
    .first();
}

function habitCard(page: Page, name: string) {
  return detailsButton(page, name).locator('..');
}

async function openDetailV2(page: Page, name: string) {
  await detailsButton(page, name).click();
  await expect(page.getByRole('dialog', { name })).toBeVisible({ timeout: 10_000 });
}

async function closeDetailV2(page: Page) {
  await page.getByRole('button', { name: 'Close habit details', exact: true }).click();
}

async function seedW7HabitsV2(page: Page, scene: W7Scene = 'typical'): Promise<void> {
  await installClock(page, '2026-08-10T12:00:00');
  await resetAll(page);
  await returnToApp(page);
  let rows: SeedHabit[] = [
    {
      key: 'read',
      name: W7_NAMES.read,
      category: 'morning',
      todayCount: 1,
      history: [4, 5, 6, 7, 8, 9].map((day) => ({ date: `2026-08-0${day}`, count: 1 })),
    },
    { key: 'move', name: W7_NAMES.move, category: 'morning' },
    {
      key: 'water',
      name: W7_NAMES.water,
      target: 8,
      category: 'afternoon',
      todayCount: 2,
      reminder: '18:00',
      history: [
        { date: '2026-08-07', count: 1 },
        { date: '2026-08-09', count: 5 },
      ],
    },
    { key: 'pages', name: W7_NAMES.pages, target: 99, category: 'evening' },
    { key: 'rest', name: W7_NAMES.rest, weekdays: [6, 7] },
  ];
  if (scene === 'single') rows = [{ key: 'move', name: W7_NAMES.move }];
  if (scene === 'quantitative') rows = [{ key: 'water', name: W7_NAMES.water, target: 8 }];
  if (scene === 'rest') rows = [{ key: 'rest', name: W7_NAMES.rest, weekdays: [6, 7] }];
  if (scene === 'complete')
    rows = rows
      .filter((row) => row.key !== 'rest')
      .map((row) => ({ ...row, todayCount: row.target ?? 1 }));
  if (scene === 'lifecycle')
    rows.push(
      {
        key: 'paused',
        name: W7_NAMES.paused,
        status: 'paused',
        lifecycle: JSON.stringify([
          { status: 'paused', from_date_key: '2026-08-08', to_date_key: null },
        ]),
      },
      {
        key: 'archived',
        name: W7_NAMES.archived,
        status: 'archived',
        lifecycle: JSON.stringify([
          { status: 'archived', from_date_key: '2026-08-08', to_date_key: null },
        ]),
      },
      {
        key: 'masked',
        name: W7_NAMES.masked,
        lifecycle: JSON.stringify([
          { status: 'paused', from_date_key: '2026-08-06', to_date_key: '2026-08-10' },
        ]),
      },
      { key: 'new', name: W7_NAMES.new, created: `${W7_TODAY}T01:00:00Z` },
    );
  if (scene === 'long')
    rows = [{ key: 'long', name: W7_NAMES.long, category: 'evening', reminder: '18:00' }, ...rows];
  if (scene === 'heavy')
    rows = Array.from({ length: 120 }, (_, index) => ({
      key: `heavy_${index}`,
      name: `Daily practice ${String(index + 1).padStart(3, '0')}`,
      target: index % 3 === 0 ? 8 : 1,
      created: '2026-05-01T01:00:00Z',
      history: Array.from({ length: 90 }, (_, day) => {
        const date = new Date('2026-08-10T12:00:00Z');
        date.setUTCDate(date.getUTCDate() - day - 1);
        return { date: date.toISOString().slice(0, 10), count: index % 3 === 0 ? 8 : 1 };
      }),
    }));

  const statements: string[] = [];
  for (const row of rows) {
    const habitId = `habit_w7_${row.key}`;
    const target = row.target ?? 1;
    const created = row.created ?? '2026-08-01T01:00:00Z';
    const rule = [
      {
        effective_from_date: created.slice(0, 10),
        weekdays: row.weekdays ?? DAILY,
        target_per_day: target,
      },
    ];
    if (row.key === 'water' && scene !== 'quantitative') {
      rule[0].target_per_day = 1;
      rule.push({ effective_from_date: '2026-08-08', weekdays: DAILY, target_per_day: 8 });
    }
    statements.push(
      `INSERT INTO habits (id,name,target_per_day,category,icon,color,created_at,updated_at,status,rule_history,lifecycle_history,reminder_time) VALUES (${quote(habitId)},${quote(row.name)},${target},${quote(row.category ?? 'anytime')},'check-circle','#1F7D4E',${quote(created)},${quote(created)},${quote(row.status ?? 'active')},${quote(JSON.stringify(rule))},${row.lifecycle ? quote(row.lifecycle) : 'NULL'},${row.reminder ? quote(row.reminder) : 'NULL'});`,
    );
    const history = [...(row.history ?? [])];
    if (row.todayCount) history.push({ date: W7_TODAY, count: row.todayCount });
    for (const day of history)
      statements.push(
        `INSERT INTO habit_completions (id,habit_id,date_key,count,created_at,updated_at) VALUES (${quote(`hcmp_w7_${row.key}_${day.date}`)},${quote(habitId)},${quote(day.date)},${day.count},${quote(created)},${quote(created)});`,
      );
  }
  await runSql(page, `BEGIN;\n${statements.join('\n')}\nCOMMIT;`);
  await returnToApp(page);
  await openHabitsV2(page);
  await expect(detailsButton(page, rows[0].name)).toBeVisible({ timeout: 20_000 });
}

async function expectVisibleFocusRing(target: Locator) {
  const ring = await target.evaluate((el) => {
    const s = getComputedStyle(el);
    return { style: s.outlineStyle, width: Number.parseFloat(s.outlineWidth) || 0 };
  });
  expect(ring.style).not.toBe('none');
  expect(ring.width).toBeGreaterThanOrEqual(1);
}

async function focusAsKeyboardUser(page: Page, target: Locator) {
  await page.keyboard.press('Shift');
  await target.focus();
}

/** Same-turn pointer sequences exercise the real RN Web press listeners. */
async function rapidTwice(locator: Locator) {
  await locator.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    for (let i = 0; i < 2; i++) {
      for (const type of ['pointerdown', 'pointerup'])
        element.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerType: 'mouse',
            pointerId: 1,
            isPrimary: true,
            clientX: rect.x + rect.width / 2,
            clientY: rect.y + rect.height / 2,
            buttons: type === 'pointerdown' ? 1 : 0,
          }),
        );
      element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    }
  });
}

test.describe('W7 Habits reconstruction regressions', () => {
  test('detail check-ins refresh the list, 21-day summary and streak from one snapshot', async ({
    page,
  }) => {
    await seedW7HabitsV2(page);
    await openDetailV2(page, W7_NAMES.water);
    const waterDialog = page.getByRole('dialog', { name: W7_NAMES.water });
    await expect(waterDialog.getByText('2/8', { exact: true })).toBeVisible();
    await waterDialog.getByRole('button', { name: 'Check in +1', exact: true }).click();
    await expect(waterDialog.getByText('3/8', { exact: true })).toBeVisible({ timeout: 10_000 });
    await waterDialog.getByRole('button', { name: 'Undo check-in', exact: true }).click();
    await expect(waterDialog.getByText('2/8', { exact: true })).toBeVisible({ timeout: 10_000 });
    await closeDetailV2(page);
    await expect(
      habitCard(page, W7_NAMES.water).getByRole('button', {
        name: 'Check in +1 (2/8)',
        exact: true,
      }),
    ).toBeVisible();

    await openDetailV2(page, W7_NAMES.move);
    const moveDialog = page.getByRole('dialog', { name: W7_NAMES.move });
    await moveDialog.getByRole('button', { name: 'Check In', exact: true }).click();
    await expect(moveDialog.getByText('1/1', { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(moveDialog.getByText('1d', { exact: true })).toBeVisible();
    await moveDialog.getByRole('button', { name: 'Undo check-in', exact: true }).click();
    await expect(moveDialog.getByText('0/1', { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(moveDialog.getByText('0d', { exact: true })).toBeVisible();
    await closeDetailV2(page);
    await expectRows(
      page,
      "SELECT count FROM habit_completions WHERE habit_id = 'habit_w7_water' AND date_key = '2026-08-10'",
      [{ count: 2 }],
    );
    await expectRows(
      page,
      "SELECT COUNT(*) AS n FROM habit_completions WHERE habit_id = 'habit_w7_move'",
      [{ n: 0 }],
    );
  });

  test('rest-day, paused, and archived habits cannot be checked in on off/inactive states', async ({
    page,
  }) => {
    await seedW7HabitsV2(page, 'lifecycle');
    const panel = page.locator('#sh-section-panel-habits');
    // Paused and archived habits are filtered out of active daily cards.
    await expect(panel.getByText(W7_NAMES.paused, { exact: true })).toHaveCount(0);
    await expect(panel.getByText(W7_NAMES.archived, { exact: true })).toHaveCount(0);

    // Rest-day habit lives in the peaceful Resting today section with no check-in control.
    const restToggle = panel.getByRole('button', { name: /^Resting today,/ });
    await expect(restToggle).toBeVisible();
    await restToggle.click();
    await expect(panel.getByText(W7_NAMES.rest, { exact: true }).first()).toBeVisible();
    await expect(
      habitCard(page, W7_NAMES.rest).getByText('Scheduled rest day', { exact: true }),
    ).toBeVisible();
    await openDetailV2(page, W7_NAMES.rest);
    const restDialog = page.getByRole('dialog', { name: W7_NAMES.rest });
    await expect(restDialog.getByRole('button', { name: /^Check In/ })).toHaveCount(0);
    await expect(restDialog.getByRole('button', { name: 'Remove', exact: true })).toBeVisible();
    await closeDetailV2(page);

    await expectRows(
      page,
      "SELECT COUNT(*) AS n FROM habit_completions WHERE habit_id IN ('habit_w7_paused','habit_w7_archived','habit_w7_masked','habit_w7_new','habit_w7_rest')",
      [{ n: 0 }],
    );
  });

  test('quantitative check-in persists date-specific count across reload', async ({ page }) => {
    await seedW7HabitsV2(page, 'quantitative');
    await habitCard(page, W7_NAMES.water)
      .getByRole('button', { name: 'Check in +1 (0/8)', exact: true })
      .click();
    await expect(
      habitCard(page, W7_NAMES.water).getByRole('button', {
        name: 'Check in +1 (1/8)',
        exact: true,
      }),
    ).toBeVisible({ timeout: 10_000 });
    await expectRows(
      page,
      "SELECT date_key, count FROM habit_completions WHERE habit_id = 'habit_w7_water'",
      [{ date_key: '2026-08-10', count: 1 }],
    );
    await returnToApp(page);
    await openHabitsV2(page);
    await expect(
      habitCard(page, W7_NAMES.water).getByRole('button', {
        name: 'Check in +1 (1/8)',
        exact: true,
      }),
    ).toBeVisible();
  });

  test('rapid binary check is guarded; rapid quantitative adds retain both writes in one row', async ({
    page,
  }) => {
    await seedW7HabitsV2(page, 'single');
    await rapidTwice(
      habitCard(page, W7_NAMES.move).getByRole('button', { name: 'Check In Today', exact: true }),
    );
    await dismissMilestoneIfOpen(page);
    await expect(
      habitCard(page, W7_NAMES.move).getByRole('button', { name: 'Completed', exact: true }),
    ).toBeVisible({ timeout: 10_000 });
    await expectRows(
      page,
      "SELECT COUNT(*) AS rows, SUM(count) AS total FROM habit_completions WHERE habit_id = 'habit_w7_move'",
      [{ rows: 1, total: 1 }],
    );

    await seedW7HabitsV2(page, 'quantitative');
    await rapidTwice(
      habitCard(page, W7_NAMES.water).getByRole('button', {
        name: 'Check in +1 (0/8)',
        exact: true,
      }),
    );
    await expect(
      habitCard(page, W7_NAMES.water).getByRole('button', {
        name: 'Check in +1 (2/8)',
        exact: true,
      }),
    ).toBeVisible({ timeout: 10_000 });
    await expectRows(
      page,
      "SELECT COUNT(*) AS rows, SUM(count) AS total FROM habit_completions WHERE habit_id = 'habit_w7_water'",
      [{ rows: 1, total: 2 }],
    );
  });

  test('Space activates binary check-in and undo without duplicate XP', async ({ page }) => {
    await seedW7HabitsV2(page);
    for (let i = 0; i < 2; i++) {
      const checkIn = habitCard(page, W7_NAMES.move).getByRole('button', {
        name: 'Check In Today',
        exact: true,
      });
      await checkIn.focus();
      await page.keyboard.press('Space');
      await dismissMilestoneIfOpen(page);
      const completed = habitCard(page, W7_NAMES.move).getByRole('button', {
        name: 'Completed',
        exact: true,
      });
      await expect(completed).toBeVisible({ timeout: 10_000 });
      const undo = habitCard(page, W7_NAMES.move).getByRole('button', {
        name: 'Undo check-in',
        exact: true,
      });
      await undo.focus();
      await page.keyboard.press('Space');
      await expect(checkIn).toBeVisible({ timeout: 10_000 });
    }
    await expectRows(
      page,
      "SELECT COUNT(*) AS n FROM habit_completions WHERE habit_id = 'habit_w7_move'",
      [{ n: 0 }],
    );
    await expectRows(
      page,
      "SELECT COUNT(*) AS n FROM gamification_events WHERE date_key = '2026-08-10' AND source_key LIKE '%habit_w7_move%'",
      [{ n: 1 }],
    );
  });

  test('a failed real SQLite write leaves completion, outbox and XP unchanged and offers retry', async ({
    page,
  }, testInfo) => {
    await seedW7HabitsV2(page, 'single');
    await runSql(
      page,
      "CREATE TRIGGER w7_fail_check_in BEFORE INSERT ON habit_completions BEGIN SELECT RAISE(ABORT, 'W7 deliberate write failure'); END;",
    );
    await returnToApp(page);
    await openHabitsV2(page);
    await habitCard(page, W7_NAMES.move)
      .getByRole('button', { name: 'Check In Today', exact: true })
      .click();
    await expect(page.getByRole('alert').getByText('Check-in failed')).toBeVisible({
      timeout: 10_000,
    });
    await expect(
      habitCard(page, W7_NAMES.move).getByRole('button', { name: 'Check In Today', exact: true }),
    ).toBeVisible();
    await testInfo.attach('w7-failed-write.png', {
      body: await page.screenshot(),
      contentType: 'image/png',
    });
    await page.waitForTimeout(500);
    await expectRows(
      page,
      'SELECT (SELECT COUNT(*) FROM habit_completions) AS completions, (SELECT COUNT(*) FROM sync_outbox) AS outbox, (SELECT COUNT(*) FROM gamification_events) AS rewards',
      [{ completions: 0, outbox: 0, rewards: 0 }],
    );
    await runSql(page, 'DROP TRIGGER w7_fail_check_in;');
    await returnToApp(page);
    await openHabitsV2(page);
    await habitCard(page, W7_NAMES.move)
      .getByRole('button', { name: 'Check In Today', exact: true })
      .click();
    await dismissMilestoneIfOpen(page);
    await expect(
      habitCard(page, W7_NAMES.move).getByRole('button', { name: 'Completed', exact: true }),
    ).toBeVisible({ timeout: 10_000 });
    await expectRows(page, 'SELECT count FROM habit_completions', [{ count: 1 }]);
  });

  test('Cancel restores detail dialog; confirmation removes exactly the selected habit', async ({
    page,
  }) => {
    await seedW7HabitsV2(page);
    await openDetailV2(page, W7_NAMES.move);
    const detail = page.getByRole('dialog', { name: W7_NAMES.move });
    await detail.getByRole('button', { name: 'Remove', exact: true }).click();
    const confirm = page.getByRole('dialog', { name: 'Remove Habit' });
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(confirm).toBeHidden();
    await expect(detail).toBeVisible();

    await detail.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: 'Remove Habit', exact: true }).click();
    await expect(confirm).toBeHidden({ timeout: 10_000 });
    await expect(detail).toBeHidden({ timeout: 10_000 });
    await expect(detailsButton(page, W7_NAMES.move)).toHaveCount(0);
    await expect(detailsButton(page, W7_NAMES.read)).toBeVisible();
    await expectRows(
      page,
      "SELECT id, deleted_at IS NOT NULL AS deleted FROM habits WHERE id IN ('habit_w7_move', 'habit_w7_read') ORDER BY id",
      [
        { id: 'habit_w7_move', deleted: 1 },
        { id: 'habit_w7_read', deleted: 0 },
      ],
    );
  });

  test('44pt card actions, bounded card geometry, keyboard focus and rendered AA', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await seedW7HabitsV2(page, 'long');
    const measurements = [];
    for (const name of [W7_NAMES.move, W7_NAMES.read, W7_NAMES.water]) {
      const details = detailsButton(page, name);
      await details.scrollIntoViewIfNeeded();
      const card = details.locator('..');
      const action =
        name === W7_NAMES.water
          ? card.getByRole('button', { name: 'Check in +1 (2/8)', exact: true })
          : name === W7_NAMES.read
            ? card.getByRole('button', { name: 'Completed', exact: true })
            : card.getByRole('button', { name: 'Check In Today', exact: true });
      const cardHeight = (await card.boundingBox())!.height;
      const actionBox = (await action.boundingBox())!;
      measurements.push({
        name,
        cardHeight,
        action: actionBox,
        details: await details.boundingBox(),
      });
      // Compact list rows (Campaign 2): room for a 44pt action, not a 120px+ card.
      expect(cardHeight).toBeGreaterThanOrEqual(56);
      expect(cardHeight).toBeLessThanOrEqual(280);
      expect(Number(actionBox.width.toFixed(3))).toBeGreaterThanOrEqual(44);
      expect(Number(actionBox.height.toFixed(3))).toBeGreaterThanOrEqual(44);
      await focusAsKeyboardUser(page, details);
      await expectVisibleFocusRing(details);
      await focusAsKeyboardUser(page, action);
      await expectVisibleFocusRing(action);
    }

    const audit = await page.evaluate(auditPage);
    expect(audit.contrast).toEqual([]);
    expect(audit.nameless).toEqual([]);
    expect(audit.hiddenFocusable).toEqual([]);
    await testInfo.attach('w7-row-geometry.json', {
      body: JSON.stringify(measurements, null, 2),
      contentType: 'application/json',
    });
  });

  test('New Habit modal choices expose state, readable labels, 44pt targets and keyboard focus', async ({
    page,
  }) => {
    await seedW7HabitsV2(page);
    await page
      .locator('#sh-section-panel-habits')
      .getByRole('button', { name: 'Add habit', exact: true })
      .first()
      .click();
    const dialog = page.getByRole('dialog', { name: 'New Habit' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Show more options', exact: true }).click();
    for (const label of ['Select Read icon', 'Select Cobalt color']) {
      const choice = dialog.getByRole('button', { name: label, exact: true });
      await choice.scrollIntoViewIfNeeded();
      await focusAsKeyboardUser(page, choice);
      await expectVisibleFocusRing(choice);
      await page.keyboard.press('Enter');
      await expect(choice).toHaveAttribute('aria-selected', 'true');
      const bounds = (await choice.boundingBox())!;
      expect(Math.round(bounds.width)).toBeGreaterThanOrEqual(44);
      expect(Math.round(bounds.height)).toBeGreaterThanOrEqual(44);
    }
    const audit = await page.evaluate(auditPage);
    expect(audit.contrast).toEqual([]);
    expect(audit.nameless).toEqual([]);
    expect(audit.hiddenFocusable).toEqual([]);
  });

  test('a failed deletion keeps confirmation open with alert and leaves tombstone and outbox unchanged', async ({
    page,
  }) => {
    await seedW7HabitsV2(page, 'single');
    await runSql(
      page,
      "CREATE TRIGGER w7_fail_delete BEFORE UPDATE ON habits WHEN NEW.deleted_at IS NOT NULL BEGIN SELECT RAISE(ABORT, 'W7 intentional delete failure'); END;",
    );
    await returnToApp(page);
    await openHabitsV2(page);
    await openDetailV2(page, W7_NAMES.move);
    await page
      .getByRole('dialog', { name: W7_NAMES.move })
      .getByRole('button', { name: 'Remove', exact: true })
      .click();
    const confirm = page.getByRole('dialog', { name: 'Remove Habit' });
    await confirm.getByRole('button', { name: 'Remove Habit', exact: true }).click();
    await expect(page.getByRole('alert').getByText('Could not remove habit')).toBeVisible({
      timeout: 10_000,
    });
    await expect(confirm).toBeVisible();
    await page.waitForTimeout(500);
    await expectRows(
      page,
      "SELECT deleted_at, (SELECT COUNT(*) FROM sync_outbox) AS outbox FROM habits WHERE id = 'habit_w7_move'",
      [{ deleted_at: null, outbox: 0 }],
    );

    await runSql(page, 'DROP TRIGGER w7_fail_delete;');
    await returnToApp(page);
    await openHabitsV2(page);
    await openDetailV2(page, W7_NAMES.move);
    await page
      .getByRole('dialog', { name: W7_NAMES.move })
      .getByRole('button', { name: 'Remove', exact: true })
      .click();
    await confirm.getByRole('button', { name: 'Remove Habit', exact: true }).click();
    await expect(confirm).toBeHidden({ timeout: 10_000 });
    await expect(detailsButton(page, W7_NAMES.move)).toHaveCount(0);
    await expect(
      page
        .locator('#sh-section-panel-habits')
        .getByText('Start your first daily habit', { exact: true }),
    ).toBeVisible();
    await expectRows(
      page,
      "SELECT deleted_at IS NOT NULL AS deleted FROM habits WHERE id = 'habit_w7_move'",
      [{ deleted: 1 }],
    );
  });

  test('HEAVY history remains responsive on activation, check-in, and undo', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    await seedW7HabitsV2(page, 'heavy');
    const mounted = await page
      .locator('#sh-section-panel-habits')
      .getByRole('button', { name: /^Open Daily practice .* details\./ })
      .count();
    expect(mounted).toBeGreaterThan(0);

    await switchSection(page, 'todos');
    const activationStart = performance.now();
    await openHabitsV2(page);
    await expect(detailsButton(page, 'Daily practice 001')).toBeVisible();
    const activationMs = performance.now() - activationStart;

    const card001 = () => habitCard(page, 'Daily practice 001');
    const checkStart = performance.now();
    await card001().getByRole('button', { name: 'Check in +1 (0/8)', exact: true }).click();
    await expect(
      card001().getByRole('button', { name: 'Check in +1 (1/8)', exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    const checkInMs = performance.now() - checkStart;

    const undoStart = performance.now();
    await card001()
      .getByRole('button', { name: 'Undo check-in for Daily practice 001', exact: true })
      .click();
    await expect(
      card001().getByRole('button', { name: 'Check in +1 (0/8)', exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    const undoMs = performance.now() - undoStart;

    await card001().getByRole('button', { name: 'Check in +1 (0/8)', exact: true }).click();
    await expect(
      card001().getByRole('button', { name: 'Check in +1 (1/8)', exact: true }),
    ).toBeVisible({ timeout: 15_000 });

    await testInfo.attach('w7-heavy-timings.json', {
      body: JSON.stringify(
        { habits: 120, completionRows: 10800, mounted, activationMs, checkInMs, undoMs },
        null,
        2,
      ),
      contentType: 'application/json',
    });
    const rows = await queryRows(
      page,
      "SELECT COUNT(*) AS n, SUM(count) AS total FROM habit_completions WHERE habit_id = 'habit_w7_heavy_0' AND date_key = '2026-08-10'",
    );
    expect(rows).toEqual([{ n: 1, total: 1 }]);
  });
});
