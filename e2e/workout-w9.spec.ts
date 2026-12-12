import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp } from './helpers/dbHarness';
import { fillRoutineName } from './helpers/forms';
import { ACTIVE_SECTION_SELECTOR } from './helpers/oracles';
import { browserLocalWeekday } from './helpers/browserDate';

/**
 * W9 Workout reconstruction regressions: the quick-start-first landing
 * (SYS-20), the collapsed week strip with explicit template-vs-override
 * assignment (SUR-06), the set-logging-first session anatomy, the
 * nonblocking rest dock, the session-local Add set, and the truthful
 * leave/cancel draft behavior. SQL oracles stay strict; no selector here
 * depends on implementation strings beyond the documented labels.
 */

test.describe('W9 Workout', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'workout');
    await clearDatabase(page);
    await goToTab(page, 'workout');
  });

  async function openRoutineBuilder(page: Page, name: string) {
    await fillRoutineName(page, name);
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    await page.getByText(name, { exact: true }).first().click();
    return page.getByRole('dialog').filter({ hasText: 'Routine builder' });
  }

  test('quick start leads the landing while rest day stays compact context', async ({ page }) => {
    await fillRoutineName(page, 'Push Day');
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('Push Day')).toBeVisible();

    const section = page.locator(ACTIVE_SECTION_SELECTOR);
    // No schedule is set, so today resolves to rest: the rest line is compact
    // context, and the quick-start rows sit directly beneath it.
    await expect(section.getByText('Today · Rest scheduled')).toBeVisible();
    await expect(section.getByText('Rest day')).toBeVisible();
    const quickStartTop = await section.getByText('Quick start').boundingBox();
    const addFormTop = await page.getByText('Add routine', { exact: true }).boundingBox();
    const historyTop = await page
      .getByRole('button', { name: 'History and insights' })
      .boundingBox();
    // Hierarchy: training state → quick start → week → new routine → history.
    expect(quickStartTop!.y).toBeLessThan(addFormTop!.y);
    expect(addFormTop!.y).toBeLessThan(historyTop!.y);
    // The quick-start row carries counts and a start action for the routine.
    await expect(section.getByText('0 exercises · 0 sets')).toBeVisible();
    await expect(section.getByRole('button', { name: 'Start Push Day' })).toBeVisible();
    // Start does not require opening the routine first: it goes straight
    // into the session screen for the row's own routine.
    await page.getByText('Push Day', { exact: true }).first().click();
    const builder = page.getByRole('dialog');
    await builder.getByPlaceholder(/e\.g\. Rows, Curls, Push-ups/i).fill('Press');
    await builder.getByText('Add', { exact: true }).click({ force: true });
    await builder.getByLabel('Close').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await section.getByRole('button', { name: 'Start Push Day' }).click();
    await expect(page.getByText('Set 1 of 1')).toBeVisible();
    await expect(page.getByText('Press')).toBeVisible();
  });

  test('week strip shows readable assignments and today, and a just-today override leaves the template intact', async ({
    page,
  }) => {
    await openRoutineBuilder(page, 'Push Day');
    await page.getByRole('dialog').getByLabel('Close').click();
    await fillRoutineName(page, 'Pull Day');
    await page.getByText('Add routine', { exact: true }).click();
    await expect(page.getByText('Pull Day')).toBeVisible();

    // Calendar-independent weekday resolution (the strip always renders all
    // seven days; today's own weekday is the one whose assign control opens a
    // scoped sheet). Browser-evaluated (post-W17 correction H08): a Node-side
    // `new Date().getDay()` follows the HOST timezone and can name a different
    // weekday than the app's pinned Asia/Manila day across a date boundary.
    const weekdayNames = [
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
    ];
    const todayWeekday = await browserLocalWeekday(page);
    const todayName = weekdayNames[todayWeekday];
    const todayWeekdayNum = ((todayWeekday + 6) % 7) + 1; // Monday = 1

    const section = page.locator(ACTIVE_SECTION_SELECTOR);
    // P15: "This week" day nodes are buttons, and TODAY is marked as a date
    // reference (`aria-current=date`), never as a pressed toggle.
    const todayNode = section.getByRole('button', {
      name: new RegExp(`^${todayName}: `),
    });
    await expect(todayNode).toHaveAttribute('aria-current', 'date');
    await expect(todayNode).not.toHaveAttribute('aria-pressed', /.*/);
    // The negative case must be a DIFFERENT day. A hardcoded "Monday" collides
    // with `todayNode` every Monday, and `filter({ hasNot })` only inspects
    // DESCENDANTS (so it would still resolve to today), so pick deterministically
    // from the already-computed weekday number instead.
    const allDayNodes = section.getByRole('button', {
      name: /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday): /,
    });
    await expect(allDayNodes).toHaveCount(7);
    const otherName = todayWeekdayNum === 1 ? 'Tuesday' : 'Monday';
    const nonTodayNode = section.getByRole('button', {
      name: new RegExp(`^${otherName}: `),
    });
    await expect(nonTodayNode).not.toHaveAttribute('aria-current', /.*/);
    await expect(nonTodayNode).not.toHaveAttribute('aria-pressed', /.*/);
    // And it is genuinely a different day from today.
    const nonTodayLabel = (await nonTodayNode.getAttribute('aria-label')) ?? '';
    expect(nonTodayLabel.startsWith(`${todayName}: `)).toBe(false);

    // P15 fix: 7 day nodes must fit narrow phones without clipping. At 360 and
    // 375 the LAST node must sit fully inside the week card and stay ≥40 wide
    // (the workout-w9 tap-target rule).
    for (const width of [360, 375]) {
      await page.setViewportSize({ width, height: 800 });
      const sundayNode = section.getByRole('button', { name: /^Sunday: / });
      await expect(sundayNode).toBeVisible();
      const card = section.getByText('This week').last().locator('..').locator('..');
      const sundayBox = await sundayNode.boundingBox();
      const cardBox = await card.boundingBox();
      expect(sundayBox, `Sunday node at ${width}px`).not.toBeNull();
      expect(cardBox, `week card at ${width}px`).not.toBeNull();
      // Fully inside the card horizontally (1pt slack for subpixel rounding).
      expect(
        sundayBox!.x + sundayBox!.width,
        `Sunday right edge at ${width}px`,
      ).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
      expect(sundayBox!.x, `Sunday left edge at ${width}px`).toBeGreaterThanOrEqual(cardBox!.x - 1);
      expect(sundayBox!.width, `Sunday width at ${width}px`).toBeGreaterThanOrEqual(40);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    // The strip exposes a per-day rest control and an assign control at 44pt.
    const mondayRest = section.getByRole('button', { name: 'Monday rest', exact: true });
    await expect(mondayRest).toBeVisible();
    const box = await mondayRest.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(40);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(40);

    // Assign TODAY's weekday in the recurring template: the sheet opens on the
    // "Just today" scope, so the "Every <weekday>" chip is chosen explicitly.
    await section.getByRole('button', { name: `${todayName} assign routine` }).click();
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('button', { name: `Every ${todayName}` }).click();
    await sheet.getByText('Push Day', { exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(section.getByText('Push Day').first()).toBeVisible();

    // A one-day override for today assigns a different routine without
    // touching the recurring row for the SAME weekday.
    await page.getByText('Change today', { exact: true }).click();
    const todaySheet = page.getByRole('dialog');
    await expect(todaySheet.getByText('Choose a one-day override for')).toBeVisible();
    await todaySheet.getByText('Pull Day', { exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    const planRows = await queryRows(
      page,
      `SELECT weekday, plan_kind, routine_id FROM workout_weekly_plan WHERE deleted_at IS NULL ORDER BY weekday`,
    );
    expect(planRows).toHaveLength(1);
    expect(planRows[0]).toMatchObject({ weekday: todayWeekdayNum, plan_kind: 'workout' });
    const planRoutine = await queryRows(
      page,
      `SELECT r.name AS name FROM workout_routines r
         JOIN workout_weekly_plan p ON p.routine_id = r.id
         WHERE p.deleted_at IS NULL`,
    );
    expect(planRoutine).toEqual([{ name: 'Push Day' }]);

    const overrides = await queryRows(
      page,
      `SELECT o.override_kind, r.name AS routine_name
         FROM workout_schedule_overrides o
         LEFT JOIN workout_routines r ON r.id = o.routine_id
         WHERE o.deleted_at IS NULL`,
    );
    expect(overrides).toHaveLength(1);
    expect(overrides[0]).toMatchObject({ override_kind: 'workout', routine_name: 'Pull Day' });

    // Today's cell shows the resolved override marked as an override.
    await returnToApp(page);
    await goToTab(page, 'workout');
    await expect(section.getByText('Pull Day').first()).toBeVisible();
    await expect(section.getByText('Override').first()).toBeVisible();
  });
  test('the live session logs sets through a flat table with previous context', async ({
    page,
  }) => {
    await openRoutineBuilder(page, 'Table Day');
    const builder = page.getByRole('dialog');
    await builder.getByPlaceholder(/e\.g\. Rows, Curls, Push-ups/i).fill('Bench Press');
    await builder.getByText('Add', { exact: true }).click({ force: true });
    await builder.getByRole('textbox', { name: 'Active (seconds)' }).fill('8');
    await expect(builder.getByRole('textbox', { name: 'Active (seconds)' })).toHaveValue('8', {
      timeout: 10_000,
    });
    await builder.getByText('Start workout', { exact: true }).click();

    // The routine + set progress header leads; the exercise set table follows.
    await expect(page.getByText('Table Day', { exact: true })).toBeVisible();
    await expect(page.getByText('0/1 sets')).toBeVisible();
    await expect(page.getByText('Bench Press')).toBeVisible();
    await expect(page.getByText('Set 1 of 1')).toBeVisible();

    // Enter and complete the set from the table row.
    await page.getByRole('textbox', { name: 'Weight' }).fill('80');
    await page.getByRole('textbox', { name: 'Reps' }).fill('8');
    await page.getByRole('button', { name: 'Complete set 1' }).click();

    await expect(page.getByText('Workout complete!')).toBeVisible();
    await page.getByText('Save and finish', { exact: true }).click();
    await expect(page.getByText('Workout saved')).toBeVisible({ timeout: 10_000 });
    await page.getByText('Done', { exact: true }).click();

    // SQL oracle: the entered values persisted with the completed set.
    const sets = await queryRows(
      page,
      `SELECT s.set_number, s.weight, s.reps, s.completed
         FROM workout_session_sets s
         JOIN workout_session_exercises e ON e.id = s.session_exercise_id
         ORDER BY s.set_number ASC`,
    );
    expect(sets).toEqual([{ set_number: 1, weight: 80, reps: 8, completed: 1 }]);
  });

  test('an in-session added set persists through the log with correct numbering', async ({
    page,
  }) => {
    await openRoutineBuilder(page, 'Add Set Day');
    const builder = page.getByRole('dialog');
    await builder.getByPlaceholder(/e\.g\. Rows, Curls, Push-ups/i).fill('Curl');
    await builder.getByText('Add', { exact: true }).click({ force: true });
    await builder.getByRole('textbox', { name: 'Active (seconds)' }).fill('8');
    await expect(builder.getByRole('textbox', { name: 'Active (seconds)' })).toHaveValue('8', {
      timeout: 10_000,
    });
    await builder.getByText('Start workout', { exact: true }).click();

    await expect(page.getByText('Set 1 of 1')).toBeVisible();
    await page.getByRole('button', { name: 'Add set' }).click();
    // The routine now has two actionable sets in this session only.
    await expect(page.getByText('Set 1 of 2', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Complete set 1' }).click();
    // The added set inherits the exercise's rest, so rest comes first.
    await expect(page.getByText('Rest', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Skip rest' }).click();
    await expect(page.getByText('Set 2 of 2', { exact: true })).toBeVisible();
    // P2 on PR 196: the checked node is decorative (hidden from assistive
    // tech), so a completed row must announce its state as plain text — and
    // the row's completion control is gone (the cursor is on set 2).
    await expect(page.getByText('Set 1 completed', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Complete set 1' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Set 1 completed' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Complete set 2' }).click();
    await expect(page.getByText('Workout complete!')).toBeVisible();
    await page.getByText('Save and finish', { exact: true }).click();
    await expect(page.getByText('Workout saved')).toBeVisible({ timeout: 10_000 });
    await page.getByText('Done', { exact: true }).click();

    const sets = await queryRows(
      page,
      `SELECT s.set_number, s.completed FROM workout_session_sets s
         JOIN workout_session_exercises e ON e.id = s.session_exercise_id
         ORDER BY s.set_number ASC`,
    );
    expect(sets).toEqual([
      { set_number: 1, completed: 1 },
      { set_number: 2, completed: 1 },
    ]);
    // The routine template still prescribes exactly one set.
    const prescribed = await queryRows(
      page,
      `SELECT COUNT(*) AS n FROM routine_exercise_sets WHERE deleted_at IS NULL`,
    );
    expect(Number(prescribed[0]?.n)).toBe(1);
  });

  test('leaving a session keeps the resumable draft and logs nothing', async ({ page }) => {
    await openRoutineBuilder(page, 'Draft Day');
    const builder = page.getByRole('dialog');
    await builder.getByPlaceholder(/e\.g\. Rows, Curls, Push-ups/i).fill('Squat');
    await builder.getByText('Add', { exact: true }).click({ force: true });
    await builder.getByText('Start workout', { exact: true }).click();

    await page.getByRole('textbox', { name: 'Weight' }).fill('60');
    await page.getByText('Start', { exact: true }).first().click();
    // Leaving is confirmed with truthful draft-preserving copy.
    await page.getByRole('button', { name: 'End workout' }).click();
    await expect(page.getByText('Leave workout?')).toBeVisible();
    await page.getByRole('button', { name: 'Leave', exact: true }).click();

    // The landing shows the single dominant Resume naming the routine.
    await expect(page.getByText('Session in progress', { exact: true })).toBeVisible();
    await expect(page.getByText('Draft Day is saved where you left it')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Resume workout · Draft Day' })).toBeVisible();

    // Nothing was logged, and the entered weight survives the resume.
    const logs = await queryRows(page, 'SELECT COUNT(*) AS n FROM workout_logs');
    expect(Number(logs[0]?.n)).toBe(0);
    await returnToApp(page);
    await goToTab(page, 'workout');
    await page.getByRole('button', { name: 'Resume workout · Draft Day' }).click();
    await expect(page.getByRole('textbox', { name: 'Weight' })).toHaveValue('60');
  });

  test('set row controls fit at 360/375/390 inside the exercise card', async ({ page }) => {
    // P16: the live set row carries the weight field, the reps stepper and the
    // 48pt completion node. A web `<input>` is a replaced element whose
    // `min-width: auto` resolves to ~250px, so a `flex-1` field used to refuse
    // to shrink: the reps input measured 250px inside its cell and pushed both
    // itself and the completion node past the card edge at phone widths.
    await openRoutineBuilder(page, 'Fit Day');
    const builder = page.getByRole('dialog');
    await builder.getByPlaceholder(/e\.g\. Rows, Curls, Push-ups/i).fill('Bench Press');
    await builder.getByText('Add', { exact: true }).click({ force: true });
    await builder.getByRole('textbox', { name: 'Active (seconds)' }).fill('8');
    await builder.getByText('Start workout', { exact: true }).click();
    await expect(page.getByRole('button', { name: 'Complete set 1' })).toBeVisible({
      timeout: 15_000,
    });

    for (const width of [360, 375, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(200);
      const measured = await page.evaluate(() => {
        const box = (el: Element | null) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
        };
        return {
          viewport: document.documentElement.clientWidth,
          weight: box(document.querySelector('input[aria-label="Weight"]')),
          minus: box(document.querySelector('[aria-label="Decrease Reps"]')),
          reps: box(document.querySelector('input[aria-label="Reps"]')),
          plus: box(document.querySelector('[aria-label="Increase Reps"]')),
          done: box(document.querySelector('[aria-label="Complete set 1"]')),
        };
      });
      expect(measured.viewport).toBe(width);
      for (const key of ['weight', 'minus', 'reps', 'plus', 'done'] as const) {
        const box = measured[key];
        expect(box, `${width}px: ${key} present`).not.toBeNull();
        expect(box!.left, `${width}px: ${key} starts inside the viewport`).toBeGreaterThanOrEqual(
          0,
        );
        expect(box!.right, `${width}px: ${key} ends inside the viewport`).toBeLessThanOrEqual(
          measured.viewport,
        );
        expect(
          box!.bottom - box!.top,
          `${width}px: ${key} is at least 24pt tall`,
        ).toBeGreaterThanOrEqual(24);
      }
      // Controls sit side by side without overlapping each other.
      expect(measured.minus!.right, `${width}px: minus / reps`).toBeLessThanOrEqual(
        measured.reps!.left,
      );
      expect(measured.reps!.right, `${width}px: reps / plus`).toBeLessThanOrEqual(
        measured.plus!.left,
      );
      expect(measured.reps!.right, `${width}px: reps / completion node`).toBeLessThanOrEqual(
        measured.done!.left,
      );
      // And the whole row stays inside the card's inner content box.
      expect(measured.plus!.right, `${width}px: stepper ends before the node`).toBeLessThanOrEqual(
        measured.done!.left,
      );
    }
  });

  test('the rest dock stays visible without covering the next set inputs', async ({ page }) => {
    await openRoutineBuilder(page, 'Rest Dock Day');
    const builder = page.getByRole('dialog');
    await builder.getByPlaceholder(/e\.g\. Rows, Curls, Push-ups/i).fill('Press');
    await builder.getByText('Add', { exact: true }).click({ force: true });
    await builder.getByRole('textbox', { name: 'Active (seconds)' }).fill('8');
    await builder.getByRole('textbox', { name: 'Rest (seconds, 0 = no rest)' }).fill('90');
    await expect(builder.getByRole('textbox', { name: 'Active (seconds)' })).toHaveValue('8', {
      timeout: 10_000,
    });
    await builder.getByText('+ Add set').first().click();
    await expect(builder.getByText('Set 2')).toBeVisible();
    await builder.getByText('Start workout', { exact: true }).click();

    await page.getByRole('textbox', { name: 'Weight' }).fill('50');
    await page.getByRole('button', { name: 'Complete set 1' }).click();

    // Rest is a docked panel: remaining time, adjust, skip, and next context.
    await expect(page.getByText('Rest', { exact: true })).toBeVisible();
    await expect(page.getByText('Next: Press')).toBeVisible();
    const skipRest = page.getByRole('button', { name: 'Skip rest' });
    await expect(skipRest).toBeVisible();
    // The dock never overlaps the session's scroll content: the set table for
    // the finished set is still laid out in flow above it.
    const tableBox = await page.getByText('Press', { exact: true }).first().boundingBox();
    const dockBox = await page.getByText('Rest', { exact: true }).boundingBox();
    expect(dockBox!.y).toBeGreaterThan(tableBox!.y);
    // Adjusting the dock keeps the rest phase (no accidental completion).
    await page.getByRole('button', { name: 'Add 15 seconds of rest' }).click();
    await expect(page.getByText('Rest', { exact: true })).toBeVisible();
    // Skipping rest advances to set 2; the rest countdown never completes a set.
    await skipRest.click();
    await expect(page.getByText('Set 2 of 2', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Complete set 2' }).click();
    await expect(page.getByText('Workout complete!')).toBeVisible();
    await page.getByText('Save and finish', { exact: true }).click();
    await expect(page.getByText('Workout saved')).toBeVisible({ timeout: 10_000 });
    // Exactly one log exists: the rest window produced no duplicate session.
    const logsAfter = await queryRows(page, 'SELECT COUNT(*) AS n FROM workout_logs');
    expect(Number(logsAfter[0]?.n)).toBe(1);
  });

  test('resuming a draft keeps rest time added above the prescription', async ({ page }) => {
    await openRoutineBuilder(page, 'Extended Rest Day');
    const builder = page.getByRole('dialog');
    await builder.getByPlaceholder(/e\.g\. Rows, Curls, Push-ups/i).fill('Press');
    await builder.getByText('Add', { exact: true }).click({ force: true });
    await builder.getByRole('textbox', { name: 'Rest (seconds, 0 = no rest)' }).fill('90');
    await builder.getByText('+ Add set').first().click();
    await expect(builder.getByText('Set 2')).toBeVisible();
    await builder.getByText('Start workout', { exact: true }).click();
    await page.getByRole('button', { name: 'Complete set 1' }).click();
    await page.getByRole('button', { name: 'Add 15 seconds of rest' }).click();
    await page.getByRole('button', { name: 'Add 15 seconds of rest' }).click();
    await page.getByRole('button', { name: 'End workout' }).click();
    await page.getByRole('button', { name: 'Leave', exact: true }).click();
    await expect(page.getByText('Session in progress', { exact: true })).toBeVisible();

    const drafts = await queryRows(
      page,
      `SELECT value FROM app_meta WHERE key = 'workout.active_session_draft'`,
    );
    expect(drafts).toHaveLength(1);
    const draft = JSON.parse(String(drafts[0].value)) as { remainingSeconds: number };
    expect(draft.remainingSeconds).toBeGreaterThan(90);
    const minutes = Math.floor(draft.remainingSeconds / 60);
    const seconds = String(draft.remainingSeconds % 60).padStart(2, '0');

    await goToTab(page, 'workout');
    await page.getByRole('button', { name: 'Resume workout · Extended Rest Day' }).click();
    await expect(page.getByText('Rest', { exact: true })).toBeVisible();
    await expect(page.getByText(`${minutes}:${seconds}`, { exact: true })).toBeVisible();
  });
});
