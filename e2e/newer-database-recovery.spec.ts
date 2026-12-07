import Database from 'better-sqlite3';
import { expect, test } from './fixtures';
import { queryRows, runSql, waitForAppReady } from './helpers/dbHarness';

// RA-DATA-03: simulate a roll back to an app that cannot use the stored schema.
// The download must be a usable SQLite database, not just an arbitrary blob.
test('a newer database opens the recovery gate and downloads an intact SQLite snapshot', async ({
  page,
}) => {
  await page.goto('/');
  await waitForAppReady(page);
  await runSql(
    page,
    `
    UPDATE app_meta SET value = CAST(value AS INTEGER) + 1 WHERE key = 'db_schema_version';
    CREATE TABLE future_recovery_fixture (content TEXT NOT NULL);
    INSERT INTO future_recovery_fixture VALUES ('Future database records survive');
  `,
  );
  const [schema] = await queryRows(
    page,
    "SELECT value FROM app_meta WHERE key = 'db_schema_version'",
  );
  expect(schema?.value).toBeTruthy();
  await page.goto('/');
  await expect(
    page.getByText(/A newer version of super-habits saved this database/i),
  ).toBeVisible();
  await expect(page.getByText(/close the other tab/i)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Try again', exact: true })).toHaveCount(0);

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download raw database file' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('superhabits-recovery.db');
  const db = new Database(await download.path(), { readonly: true });
  try {
    expect(db.prepare('PRAGMA integrity_check').get()).toEqual({ integrity_check: 'ok' });
    expect(db.prepare("SELECT value FROM app_meta WHERE key = 'db_schema_version'").get()).toEqual(
      schema,
    );
    expect(db.prepare('SELECT content FROM future_recovery_fixture').get()).toEqual({
      content: 'Future database records survive',
    });
  } finally {
    db.close();
  }
});
