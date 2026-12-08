import { expect, test } from './fixtures';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Download } from '@playwright/test';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp } from './helpers/dbHarness';
import { goToTab, openNewTodoModal, submitTodoModal } from './helpers/navigation';
import { openSettingsScreen } from './helpers/commandObservation';

/**
 * Portable Data Export & Import V1 — web E2E.
 *
 * Deterministic round trips through the REAL web UI: export produces a local
 * Blob download (Playwright captures it directly — no OS dialog), the
 * downloaded file previews on an empty device, Cancel writes nothing, Import
 * restores the dataset, corrupt files are rejected with the database
 * unchanged, and a populated device blocks import. Owner-mismatch is covered
 * by the integration suite (the standard web build has no Supabase account).
 */

const IMPORT_INPUT = 'input[type="file"]';

async function dismissStartupRestorePromptIfPresent(page: import('@playwright/test').Page) {
  const dismissButton = page.getByText('Not now', { exact: true });
  if (await dismissButton.isVisible().catch(() => false)) {
    await dismissButton.click();
  }
}

async function addTodoViaUi(page: import('@playwright/test').Page, title: string) {
  await goToTab(page, 'todos');
  await openNewTodoModal(page);
  // fill() commits the value in ONE input event. Char-by-char type() drops
  // trailing characters on the heavy redesigned modal (controlled-input race).
  await page.getByPlaceholder(/Add a task/i).fill(title);
  await submitTodoModal(page, { waitForClose: true });
}

async function readDownload(download: Download): Promise<string> {
  const downloadPath = await download.path();
  if (downloadPath) return fs.readFile(downloadPath, 'utf8');
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

async function writeTempJson(name: string, text: string): Promise<string> {
  const filePath = path.join(os.tmpdir(), name);
  await fs.writeFile(filePath, text, 'utf8');
  return filePath;
}

/**
 * A file just past the shared V1 size contract (100 MB, `PORTABLE_V1_MAX_BYTES`
 * in `core/portable/portable.types.ts` — restated here so the E2E tree keeps
 * its existing no-path-alias-imports rule), written in chunks so the whole
 * body never sits in this process at once. The picker rejects on `File.size`.
 */
async function writeOversizedJson(name: string): Promise<string> {
  const filePath = path.join(os.tmpdir(), name);
  const handle = await fs.open(filePath, 'w');
  try {
    const chunk = Buffer.alloc(1024 * 1024, 0x20);
    let written = 0;
    while (written <= 100 * 1024 * 1024) {
      await handle.write(chunk);
      written += chunk.length;
    }
  } finally {
    await handle.close();
  }
  return filePath;
}

async function exportPortableFile(page: import('@playwright/test').Page): Promise<string> {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export data', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^superhabits-backup-.*\.json$/);
  await expect(page.getByText(/Backup exported:/)).toBeVisible();
  return readDownload(download);
}

test.describe('Portable data export & import', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('load');
    await clearDatabase(page);
  });

  test('exports a downloadable portable file containing the seeded scope', async ({ page }) => {
    await addTodoViaUi(page, 'Portable export todo');
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);

    const text = await exportPortableFile(page);

    // Envelope contract + entity content of the downloaded file.
    const file = JSON.parse(text) as Record<string, unknown>;
    expect(file.format).toBe('superhabits-portable-backup');
    expect(file.formatVersion).toBe(3);
    expect(file.backupSchemaVersion).toBe(2);
    // Scope 11 adds Migration 28 (`habits.unit`, `pomodoro_sessions.linked_habit_*`)
    // alongside Scope 10 reward history and the complete Scope 9 feature dataset.
    expect(file.backupScopeVersion).toBe(11);
    expect(typeof file.exportedAt).toBe('string');
    const entities = file.entities as Record<string, unknown[]>;
    expect(Object.keys(entities)).toHaveLength(26);
    expect(entities.todos).toHaveLength(1);
    expect(entities.todos[0]).toMatchObject({
      title: 'Portable export todo',
      recurrence_date_key: null,
      recurrence_touched: 0,
      recurrence_spawned_by_id: null,
    });
    expect(entities.todo_recurrence_series).toEqual([]);
    expect(entities.habits).toHaveLength(0);
    expect((file.integrity as Record<string, unknown>).payloadChecksum).toMatch(/^[0-9a-f]{64}$/);
    expect(text).not.toContain('access_token');
    expect(text).not.toContain('sync_outbox');
  });

  test('Settings shows how old the last export is, across a reload, and flags a stale one', async ({
    page,
  }) => {
    await addTodoViaUi(page, 'Export age todo');
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);
    const lastExport = page.getByTestId('portable-last-export');
    // No export yet: no age line, and the populated-device note is shown.
    await expect(lastExport).toHaveCount(0);
    await expect(page.getByText(/portable import is paused here/)).toBeVisible();

    await exportPortableFile(page);
    await expect(lastExport).toHaveText('Last export from this device: today.');

    // The hint is device-local (AsyncStorage → localStorage on web) and survives a reload.
    await page.reload();
    await page.waitForLoadState('load');
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);
    await expect(lastExport).toHaveText('Last export from this device: today.');

    // An old export asks for a fresh copy.
    await page.evaluate(() => {
      const old = new Date();
      old.setDate(old.getDate() - 20);
      localStorage.setItem('superhabits.portable.lastExportAt', old.toISOString());
    });
    await page.reload();
    await page.waitForLoadState('load');
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);
    await expect(lastExport).toHaveText(
      'Last export from this device: 20 days ago. Export a fresh copy so recent changes are not lost.',
    );
  });

  test('exports a large-enough representative file from many history rows', async ({ page }) => {
    // Seed 500 calorie entries directly (fast, deterministic).
    const values: string[] = [];
    for (let i = 1; i <= 500; i += 1) {
      const day = i % 30;
      values.push(
        `('cal_${1700000000000 + i}_e2e', 'Bulk food ${i}', 200, 10, 30, 5, 2, 'snack', '2026-07-${String(day + 1).padStart(2, '0')}', '2026-07-01T08:00:00.000Z', '2026-07-01T08:00:00.000Z', NULL)`,
      );
    }
    await queryRows(
      page,
      `INSERT INTO calorie_entries (id, food_name, calories, protein, carbs, fats, fiber, meal_type, consumed_on, created_at, updated_at, deleted_at) VALUES ${values.join(', ')}`,
    );
    await returnToApp(page);

    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);
    const text = await exportPortableFile(page);
    const file = JSON.parse(text) as { entities: Record<string, unknown[]> };
    expect(file.entities.calorie_entries).toHaveLength(500);
    expect(text.length).toBeGreaterThan(50_000);
  });

  test('imports the downloaded file on an empty device: preview → cancel → confirm', async ({
    page,
  }) => {
    await addTodoViaUi(page, 'Alpha task');
    await addTodoViaUi(page, 'Beta task');
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);
    const text = await exportPortableFile(page);

    // Fresh empty device.
    await clearDatabase(page);
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);
    // Portable import is the offline path: enabled on an empty device even
    // without a remote backup account.
    await expect(page.getByRole('button', { name: 'Import data', exact: true })).toBeEnabled();

    // Select the exported file → readable preview.
    const filePath = await writeTempJson('roundtrip.json', text);
    await page.locator(IMPORT_INPUT).setInputFiles(filePath);
    await expect(page.getByText('Portable Super Habits backup')).toBeVisible();
    await expect(page.getByText(/Created:/)).toBeVisible();
    await expect(page.getByText(/Todos: 2/)).toBeVisible();
    await expect(page.getByText(/Integrity: Verified/)).toBeVisible();
    await expect(page.getByText(/Settings: included/)).toBeVisible();

    // NO-WRITE-BEFORE-CONFIRM: cancel leaves the database empty.
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    const rowsAfterCancel = await queryRows(page, 'SELECT COUNT(*) AS count FROM todos');
    expect(rowsAfterCancel[0]?.count).toBe(0);
    await returnToApp(page);
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);

    // Select again and confirm.
    await page.locator(IMPORT_INPUT).setInputFiles(filePath);
    await expect(page.getByText(/Todos: 2/)).toBeVisible();
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await expect(page.getByText(/Import complete\. 2 records were restored\./)).toBeVisible();

    // The imported data is visible in the app.
    await page.getByRole('button', { name: 'Close settings', exact: true }).click();
    await goToTab(page, 'todos');
    await expect(page.getByText('Alpha task', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Beta task', { exact: true }).first()).toBeVisible();
  });

  test('restores XP in Achievements and preserves streak-freeze ledger rows', async ({ page }) => {
    const focusEvents = Array.from({ length: 7 }, (_, index) => {
      const date = `2026-10-${11 + index}`;
      const xp = [15, 15, 17, 17, 17, 17, 18][index];
      return `('gxp_1792195200000_0000001${index}','focus','pom_1792195200000_0000001${index}','${date}',${xp},'${date}T12:00:00.000Z')`;
    });
    await queryRows(
      page,
      `INSERT INTO gamification_events VALUES ${focusEvents.join(',')},
      ('gxp_1792195200000_00000021','streak_milestone','streak:3','2026-10-13',15,'2026-10-13T12:00:00.000Z'),
      ('gxp_1792195200000_00000022','streak_milestone','streak:7','2026-10-17',35,'2026-10-17T12:00:00.000Z'),
      ('gxp_1792195200000_00000023','freeze_grant','freeze:7','2026-10-17',0,'2026-10-17T12:00:00.000Z')`,
    );
    await queryRows(
      page,
      "INSERT INTO gamification_streak_freezes VALUES ('2026-10-18','2026-10-19T12:00:00.000Z')",
    );
    await returnToApp(page);

    async function expectTotalXp(xp: string) {
      await goToTab(page, 'overview');
      await page.getByRole('button', { name: /Level & Streak card — open achievements/ }).click();
      const dialog = page.getByRole('dialog');
      await expect(
        dialog.getByText('Total XP', { exact: true }).locator('..').getByText(xp, { exact: true }),
      ).toBeVisible();
      await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    }

    await expectTotalXp('166');
    await openSettingsScreen(page);
    const text = await exportPortableFile(page);
    await clearDatabase(page);
    await expectTotalXp('0');
    await openSettingsScreen(page);
    await page.locator(IMPORT_INPUT).setInputFiles({
      name: 'reward-roundtrip.json',
      mimeType: 'application/json',
      buffer: Buffer.from(text),
    });
    await expect(page.getByText(/Integrity: Verified/)).toBeVisible();
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await expect(page.getByText(/Import complete/)).toBeVisible();
    await page.getByRole('button', { name: 'Close settings', exact: true }).click();
    await expectTotalXp('166');

    // M1 retired streak-freeze UI, while preserving Scope 10 DB table & portable round-trip.
    const freezes = await queryRows(
      page,
      'SELECT date_key FROM gamification_streak_freezes ORDER BY date_key',
    );
    expect(freezes).toEqual([{ date_key: '2026-10-18' }]);
  });

  test('rejects a corrupt file and leaves the database unchanged', async ({ page }) => {
    await addTodoViaUi(page, 'Export me');
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);
    const text = await exportPortableFile(page);

    // Tamper the payload checksum.
    const file = JSON.parse(text) as Record<string, unknown>;
    const integrity = file.integrity as Record<string, unknown>;
    integrity.payloadChecksum = '0'.repeat(64);
    const corruptText = JSON.stringify(file);

    await clearDatabase(page);
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);
    const corruptPath = await writeTempJson('corrupt.json', corruptText);
    await page.locator(IMPORT_INPUT).setInputFiles(corruptPath);
    await expect(
      page.getByText(/did not pass validation|failed integrity verification/),
    ).toBeVisible();
    await expect(page.getByText('Portable Super Habits backup')).toBeHidden();

    const rows = await queryRows(page, 'SELECT COUNT(*) AS count FROM todos');
    expect(rows[0]?.count).toBe(0);
  });

  test('applies imported theme and defaults to open Settings', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await addTodoViaUi(page, 'Settings round trip');
    await openSettingsScreen(page);

    const html = page.locator('html');
    await page.getByRole('button', { name: 'Dark', exact: true }).click();
    await page.getByRole('button', { name: /Open theme picker/i }).click();
    await page.getByRole('radio', { name: 'Emerald Dark, dark theme' }).click();
    await expect(html).toHaveAttribute('data-theme-id', 'emerald-dark');

    const defaultGoal = '2000 kcal, 150g protein, 200g carbs, 65g fats.';
    const importedGoal = '2400 kcal, 150g protein, 200g carbs, 65g fats.';
    await expect(page.getByText(defaultGoal, { exact: true })).toBeVisible();
    const calories = page.getByRole('textbox', { name: 'Calories (kcal)', exact: true });
    await calories.fill('2400');
    await page.getByRole('button', { name: 'Save nutrition defaults' }).click();
    await expect(page.getByText(importedGoal, { exact: true })).toBeVisible();
    const focusMinutes = page.getByRole('textbox', { name: 'Focus minutes', exact: true });
    await expect(page.getByRole('button', { name: 'Save timer defaults' })).toBeEnabled();
    await focusMinutes.fill('35');
    await page.getByRole('button', { name: 'Save timer defaults' }).click();
    await expect(page.getByText(/^35m focus,/)).toBeVisible();
    const text = await exportPortableFile(page);

    await clearDatabase(page);
    await openSettingsScreen(page);
    await expect(html).toHaveAttribute('data-theme-id', 'light');
    await expect(page.getByText(defaultGoal, { exact: true })).toBeVisible();
    await expect(focusMinutes).toHaveValue('25');

    await page.locator(IMPORT_INPUT).setInputFiles({
      name: 'settings-roundtrip.json',
      mimeType: 'application/json',
      buffer: Buffer.from(text),
    });
    await expect(page.getByText(/Settings: included/)).toBeVisible();
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await expect(page.getByText(/Import complete\. 1 records were restored\./)).toBeVisible();

    expect(await page.evaluate(() => localStorage.getItem('superhabits.theme.mode'))).toBe('dark');
    await expect.soft(html).toHaveAttribute('data-theme-id', 'emerald-dark');
    await expect.soft(page.getByText(importedGoal, { exact: true })).toBeVisible();
    await expect.soft(calories).toHaveValue('2400');
    await expect(focusMinutes).toHaveValue('35');
  });

  test('imports a backup after a preference change on the destination device (RA-BKP-01)', async ({
    page,
  }) => {
    await addTodoViaUi(page, 'Restored after a settings change');
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);
    const text = await exportPortableFile(page);

    // Destination device: empty, but the user touches a preference first —
    // exactly the path that used to disable import permanently on a local-only
    // build. Nothing drains sync_outbox there, so the unowned synthetic
    // settings intent was counted as "local data" forever.
    //
    // A SQLite-backed settings save is used rather than the theme chip on
    // purpose: `runRecoverableSettingsMutation` commits the app_meta value AND
    // its outbox intent in ONE awaited transaction, so the visible confirmation
    // below proves the intent is durable before this test reads the database.
    // The theme chip enqueues fire-and-forget, so reading the DB harness (which
    // unloads the app) can race and discard it.
    await clearDatabase(page);
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);

    const calories = page.getByRole('textbox', { name: 'Calories (kcal)', exact: true });
    await calories.fill('1800');
    await page.getByRole('button', { name: 'Save nutrition defaults' }).click();
    await expect(
      page.getByText('1800 kcal, 150g protein, 200g carbs, 65g fats.', { exact: true }),
    ).toBeVisible();

    // The preference change really did leave an unowned settings intent behind.
    const outboxRows = await queryRows(
      page,
      `SELECT entity, owner_user_id FROM sync_outbox ORDER BY entity, id`,
    );
    await returnToApp(page);
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);
    expect(outboxRows).toEqual([{ entity: 'user_backup_settings', owner_user_id: null }]);

    // Import must still be offered, not paused.
    await expect(page.getByText(/portable import is paused here/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Import data', exact: true })).toBeEnabled();

    await page.locator(IMPORT_INPUT).setInputFiles({
      name: 'after-settings-change.json',
      mimeType: 'application/json',
      buffer: Buffer.from(text),
    });
    await expect(page.getByText(/Todos: 1/)).toBeVisible();
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await expect(page.getByText(/Import complete\. 1 records were restored\./)).toBeVisible();

    // The file's settings win over the destination device's stale preference.
    await expect(
      page.getByText('2000 kcal, 150g protein, 200g carbs, 65g fats.', { exact: true }),
    ).toBeVisible();

    // No unowned settings intent survives the import.
    const remaining = await queryRows(
      page,
      `SELECT COUNT(*) AS count FROM sync_outbox WHERE entity = 'user_backup_settings'`,
    );
    await returnToApp(page);
    expect(remaining[0]?.count).toBe(0);

    // returnToApp reloads '/' fresh, so Settings is already closed here.
    await goToTab(page, 'todos');
    await expect(
      page.getByText('Restored after a settings change', { exact: true }).first(),
    ).toBeVisible();
  });

  test('rejects invalid JSON with a readable error', async ({ page }) => {
    await clearDatabase(page);
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);
    const badPath = await writeTempJson('invalid.json', '{"format": ');
    await page.locator(IMPORT_INPUT).setInputFiles(badPath);
    await expect(page.getByText(/not valid JSON/)).toBeVisible();
    const rows = await queryRows(page, 'SELECT COUNT(*) AS count FROM todos');
    expect(rows[0]?.count).toBe(0);
  });

  test('blocks import on a populated device', async ({ page }) => {
    await addTodoViaUi(page, 'Local only task');
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);

    await expect(page.getByText(/Import is available only on an empty device/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Import data', exact: true })).toBeDisabled();
  });

  test('a rejected second pick disarms the first file instead of importing it', async ({
    page,
  }) => {
    await addTodoViaUi(page, 'Armed task');
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);
    const text = await exportPortableFile(page);

    await clearDatabase(page);
    await openSettingsScreen(page);
    await dismissStartupRestorePromptIfPresent(page);

    // First pick: a valid file, so the preview is armed and Import is enabled.
    const armedPath = await writeTempJson('armed.json', text);
    await page.locator(IMPORT_INPUT).setInputFiles(armedPath);
    await expect(page.getByText('Portable Super Habits backup')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Import', exact: true })).toBeEnabled();

    // Second pick: a file the picker rejects BEFORE validation (over the shared
    // 100 MB V1 bound). The new selection replaces the armed one, so nothing
    // is left importable: otherwise Import would silently restore the FIRST
    // file while the error describes the file the user just chose.
    const oversizedPath = await writeOversizedJson('oversized.json');
    try {
      await page.locator(IMPORT_INPUT).setInputFiles(oversizedPath);
      await expect(page.getByText(/larger than this version/)).toBeVisible();
      await expect(page.getByText('Portable Super Habits backup')).toBeHidden();
      await expect(page.getByRole('button', { name: 'Import', exact: true })).toBeHidden();

      const rows = await queryRows(page, 'SELECT COUNT(*) AS count FROM todos');
      expect(rows[0]?.count).toBe(0);
    } finally {
      await fs.unlink(oversizedPath).catch(() => undefined);
    }
  });
});
