import { test, expect } from './fixtures';
import { clearDatabase } from './helpers/db';
import { returnToApp, runSql } from './helpers/dbHarness';
import { goToTab } from './helpers/navigation';

/**
 * Prescription & live-session set stepper geometry across themes and viewports
 * on live V2 (`EnergyArenaScreen`).
 *
 * Verifies that set stepper controls (weight decrease/value/increase, reps/duration
 * decrease/value/increase, and set completion check) remain readable, unclipped,
 * and non-overlapping across `atelier` (light) and `obsidian` (dark) themes and
 * across phone/tablet/desktop viewports (`360`, `390`, `768`, `1280`).
 */

const WORKOUT_PANEL = '#sh-section-panel-workout';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await goToTab(page, 'workout');
  await clearDatabase(page);
});

test('workout set steppers and values stay readable and unclipped across themes and viewports', async ({
  page,
}) => {
  const ts = '2026-10-18T09:00:00.000Z';
  await runSql(
    page,
    `INSERT INTO workout_routines (id, name, created_at, updated_at, deleted_at)
     VALUES ('wrk_geom', 'Readable Prescriptions', '${ts}', '${ts}', NULL);
     INSERT INTO routine_exercises
       (id, routine_id, name, sort_order, modality, supports_external_load, created_at, updated_at, deleted_at)
     VALUES ('ex_geom', 'wrk_geom', 'Barbell Bench Press', 0, 'weighted_strength', 1, '${ts}', '${ts}', NULL);
     INSERT INTO routine_exercise_sets
       (id, exercise_id, set_number, target_load, target_reps_min, active_seconds, rest_seconds, created_at, updated_at, deleted_at)
     VALUES ('eset_geom_1', 'ex_geom', 1, 122.5, 200, 30, 60, '${ts}', '${ts}', NULL);`,
  );
  await returnToApp(page);
  await goToTab(page, 'workout');

  for (const world of ['atelier', 'obsidian'] as const) {
    await page.evaluate((themeId) => {
      localStorage.setItem('superhabits.v3.worldTheme', themeId);
    }, world);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await goToTab(page, 'workout');

    const panel = page.locator(WORKOUT_PANEL);
    await panel.getByRole('button', { name: 'Launch Live Session', exact: true }).first().click();
    await expect(panel.getByText('LIVE SESSION', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('122.5', { exact: true })).toBeVisible();
    await expect(panel.getByText('200', { exact: true })).toBeVisible();

    for (const width of [360, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const decW = panel.getByRole('button', { name: 'Decrease weight for set 1', exact: true });
      const valW = panel.getByText('122.5', { exact: true });
      const incW = panel.getByRole('button', { name: 'Increase weight for set 1', exact: true });
      const decR = panel.getByRole('button', { name: 'Decrease reps for set 1', exact: true });
      const valR = panel.getByText('200', { exact: true });
      const incR = panel.getByRole('button', { name: 'Increase reps for set 1', exact: true });
      const done = panel.getByRole('button', { name: 'Complete set 1', exact: true });

      const boxes = await Promise.all(
        [decW, valW, incW, decR, valR, incR, done].map((loc) => loc.boundingBox()),
      );
      for (const [idx, box] of boxes.entries()) {
        expect(box, `${world} ${width}px control[${idx}] present`).not.toBeNull();
        expect(box!.x, `${world} ${width}px control[${idx}] left`).toBeGreaterThanOrEqual(0);
        expect(
          box!.x + box!.width,
          `${world} ${width}px control[${idx}] right`,
        ).toBeLessThanOrEqual(width);
      }

      const [bDecW, bValW, bIncW, bDecR, bValR, bIncR, bDone] = boxes.map((b) => b!);
      expect(bDecW.x + bDecW.width, `${world} ${width}px decW <= valW`).toBeLessThanOrEqual(
        bValW.x + 1,
      );
      expect(bValW.x + bValW.width, `${world} ${width}px valW <= incW`).toBeLessThanOrEqual(
        bIncW.x + 1,
      );
      expect(bIncW.x + bIncW.width, `${world} ${width}px incW <= decR`).toBeLessThanOrEqual(
        bDecR.x + 1,
      );
      expect(bDecR.x + bDecR.width, `${world} ${width}px decR <= valR`).toBeLessThanOrEqual(
        bValR.x + 1,
      );
      expect(bValR.x + bValR.width, `${world} ${width}px valR <= incR`).toBeLessThanOrEqual(
        bIncR.x + 1,
      );
      expect(bIncR.x + bIncR.width, `${world} ${width}px incR <= done`).toBeLessThanOrEqual(
        bDone.x + 1,
      );

      // Value text boxes must be wide enough to display their full text without clipping.
      for (const [label, loc] of [
        ['weight', valW],
        ['reps', valR],
      ] as const) {
        const fit = await loc.evaluate((el) => ({
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
        }));
        expect(
          fit.scrollWidth,
          `${world} ${width}px ${label} text clipping: ${JSON.stringify(fit)}`,
        ).toBeLessThanOrEqual(fit.clientWidth + 1);
      }
    }
  }
});
