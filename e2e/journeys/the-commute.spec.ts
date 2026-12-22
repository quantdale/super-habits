import { expect, test, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { defineJourney } from '../helpers/journey';
import { expectOutbox, expectRows, switchSection, type OutboxRecord } from '../helpers/oracles';
import { queryRows, returnToApp, discoverWasmName, wasmAssetDirectory } from '../helpers/dbHarness';
import { resetAll } from '../helpers/reset';
import { GenerationSupabaseMock } from '../helpers/generationSupabaseMock';
import { setOffline } from '../helpers/failure';
import { clickCaloriesAddEntry, fillCaloriesMacros } from '../helpers/forms';
import { openNewTodoModal, submitTodoModal } from '../helpers/navigation';
import { DUMMY_SUPABASE_USER_ID, fulfillDummySupabaseAuth } from '../helpers/supabaseAuth';

/**
 * J3 — "The commute" (P5, Alex the Commuter). OpenSpec task 4.3.
 *
 * Offline-first sync/outbox behaviour:
 *   online, create data → go offline → create/edit/delete across todos,
 *   habits and calories → outbox grows and dedupes per (entity, id) →
 *   full reload → durable sync_outbox survived (hydrate restored it) →
 *   reconnect → each record pushed exactly once.
 *
 * What runs against the standard `dist/` build (no EXPO_PUBLIC_SUPABASE_*):
 * the whole offline half. `syncEngine.enqueue()` persists the outbox to the
 * durable `sync_outbox` table (SqliteSyncPersistence) on every enqueue, so the
 * outbox grows and survives a reload even though the Supabase adapter is a
 * no-op here. Going offline (context.setOffline) does NOT trigger a flush
 * (NetInfo only flushes on reconnect) and a reload in headless Chromium does
 * not hide the document, so the 30s interval is the only flush risk and the
 * offline phase deliberately completes well inside one 30s window.
 *
 * The reconnect-push half ("each record pushed exactly once") needs a real
 * remote boundary. It runs in the dedicated `journeys-sync` Playwright project
 * against the dummy-Supabase `dist-sync/` build (OpenSpec task 6.1a / Q5,
 * `npm run e2e:sync`); in the standard `dist/` build (no Supabase env) it is
 * runtime-gated with `test.fixme(!remoteBoundaryDetected, ...)` and skipped.
 * The boundary is detected like J4: a counting route is installed before the
 * app's first render, and a boundary is present iff the app issues a Supabase
 * request. The route withholds success (auth 400 / REST 503) through the
 * offline phase so no online flush can drain the outbox early; the reconnect
 * step swaps in a success route and forces the push exactly once.
 */

interface ExpectedRecord {
  entity: string;
  id: string;
  operation: string;
}

/**
 * Assert the sync outbox contains EXACTLY `expected` (length + membership +
 * operation) and that no (entity, id) appears twice — the dedupe oracle. Any
 * duplicate or unexpected record fails, so this doubles as the negative oracle
 * for outbox growth.
 */
async function expectOutboxRecords(page: Page, expected: ExpectedRecord[]): Promise<void> {
  await expectOutbox(page, (outbox) => {
    const key = (r: OutboxRecord) => `${r.entity}:${r.id}`;
    // On dist-sync, V2 backup backfill (`core/backup/backupBackfill.ts`) may
    // asynchronously enqueue the single synthetic `user_backup_settings:settings`
    // snapshot once the first online write binds the local owner. Validate that
    // record strictly if present and assert exact count + dedupe for all
    // user-written entity records.
    const settingsRecords = outbox.filter((r) => r.entity === 'user_backup_settings');
    if (remoteBoundaryDetected) {
      expect(settingsRecords.length, 'at most one user_backup_settings record').toBeLessThanOrEqual(
        1,
      );
      for (const rec of settingsRecords) {
        expect(rec.id, 'user_backup_settings id').toBe('settings');
        expect(rec.operation, 'user_backup_settings operation').toBe('update');
        expect(rec.updatedAt, 'user_backup_settings updatedAt').toBeTruthy();
      }
    } else {
      expect(settingsRecords, 'no synthetic settings record on local-only build').toHaveLength(0);
    }
    const entityOutbox = outbox.filter((r) => r.entity !== 'user_backup_settings');
    expect(entityOutbox, 'sync_outbox record count (growth, no extras)').toHaveLength(
      expected.length,
    );
    for (const exp of expected) {
      const rec = entityOutbox.find((r) => key(r) === `${exp.entity}:${exp.id}`);
      expect(rec, `expected outbox record for ${exp.entity}:${exp.id}`).toBeDefined();
      expect(rec?.operation, `operation for ${exp.entity}:${exp.id}`).toBe(exp.operation);
      expect(rec?.updatedAt, `updatedAt for ${exp.entity}:${exp.id}`).toBeTruthy();
    }
    expect(new Set(entityOutbox.map(key)).size, 'each (entity, id) deduped to one record').toBe(
      expected.length,
    );
  });
}

/** Read the four terminal row ids the journey created, via the DB harness. */
async function fetchJourneyIds(page: Page): Promise<{
  rideId: string;
  draftId: string;
  stretchId: string;
  trailId: string;
}> {
  const ride = await queryRows(
    page,
    "SELECT id FROM todos WHERE title = 'Commute ride' AND deleted_at IS NULL",
  );
  const draft = await queryRows(
    page,
    "SELECT id FROM todos WHERE title = 'Draft reply' AND deleted_at IS NULL",
  );
  const stretch = await queryRows(page, "SELECT id FROM habits WHERE name = 'Stretch'");
  const trail = await queryRows(
    page,
    "SELECT id FROM calorie_entries WHERE food_name = 'Trail mix' AND deleted_at IS NULL",
  );
  expect(ride, 'Commute ride row').toHaveLength(1);
  expect(draft, 'Draft reply row').toHaveLength(1);
  expect(stretch, 'Stretch habit row (soft-deleted rows persist)').toHaveLength(1);
  expect(trail, 'Trail mix row').toHaveLength(1);
  return {
    rideId: String(ride[0].id),
    draftId: String(draft[0].id),
    stretchId: String(stretch[0].id),
    trailId: String(trail[0].id),
  };
}

const installedWasmRoute = new WeakSet<Page>();

// Runtime detection of a Supabase boundary in the served build, mirroring J4:
// a counting route is installed BEFORE the app's first render; on the standard
// `dist/` build (no EXPO_PUBLIC_SUPABASE_*) the app issues no Supabase request
// and the flag stays false, while on the `dist-sync/` build (dummy env) the
// bootstrap's auth/restore calls are observed and the reconnect-push step runs.
const generationRemote = new GenerationSupabaseMock();
let supabaseRequestsSeen = 0;
let remoteBoundaryDetected = false;

/**
 * The DB harness document and worker are route-fulfilled (so they load even
 * offline), but the wa-sqlite `.wasm` it fetches comes from the real static
 * server at `/assets/...` — with the context offline that fetch fails and the
 * harness cannot open the database. Serve the same file from disk through a
 * route so row-level oracles work while offline. Call once per journey page.
 */
async function registerOfflineWasmRoute(page: Page): Promise<void> {
  if (installedWasmRoute.has(page)) return;
  // Same fail-closed ordering as installDbHarness(): discover before marking,
  // register before marking, so a discovery failure stays loud on a retry
  // instead of silently registering no route for this page.
  const name = discoverWasmName();
  const directory = wasmAssetDirectory();
  await page.route(`**/wa-sqlite/${name}`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/wasm',
      body: fs.readFileSync(path.join(directory, name)),
    }),
  );
  installedWasmRoute.add(page);
}

/**
 * Supabase route used through the ONLINE/offline phases: counts every request
 * (boundary detection) and WITHHOLDS REST success — Auth returns the stable
 * signed-in anonymous test user, while REST returns 503 — so an opportunist
 * online flush cannot drain the outbox before the reconnect assertion.
 */
async function installWithholdingSupabaseRoute(page: Page): Promise<void> {
  generationRemote.reset();
  const handler = (route: import('@playwright/test').Route) => {
    supabaseRequestsSeen += 1;
    const method = route.request().method();
    if (method === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
          'access-control-allow-methods': 'GET, POST, PATCH, DELETE, PUT, OPTIONS',
          'access-control-expose-headers': 'content-range',
        },
      });
    }
    if (route.request().url().includes('/auth/v1/')) {
      return fulfillDummySupabaseAuth(route);
    }
    return route.fulfill({
      status: 503,
      headers: { 'access-control-allow-origin': '*' },
      contentType: 'application/json',
      body: '{"error":"injected server error"}',
    });
  };
  await page.unroute('**/*.supabase.co/**').catch(() => {});
  await page
    .context()
    .unroute('**/*.supabase.co/**')
    .catch(() => {});
  await page.context().route('**/*.supabase.co/**', handler);
}

defineJourney({
  persona: 'P5 — Alex, the Commuter (offline user)',
  goal: 'offline writes survive to the outbox, dedupe, reload, and reconnect push',
  risks: ['R2', 'R5'],
  tags: ['@p5', '@sync'],
  steps: [
    {
      name: 'reset the device, boot the app, and assert the outbox starts empty',
      run: async ({ page }) => {
        // Install the counting/withholding Supabase route BEFORE the app's
        // first render so a boundary is observed (and no online flush can
        // drain the outbox early). Serve the harness wasm from disk so
        // row-level oracles work while the context is offline later.
        await installWithholdingSupabaseRoute(page);
        await resetAll(page);
        await registerOfflineWasmRoute(page);
        await returnToApp(page);
        // Negative oracle: a fresh device has no pending sync records.
        await expectOutbox(page, []);
        await returnToApp(page);
        // A boundary is present iff the app issued a Supabase request during
        // boot (only the dist-sync/ build bundles a Supabase origin).
        remoteBoundaryDetected = supabaseRequestsSeen > 0;
      },
    },
    {
      name: 'online baseline: create a todo (Commute ride)',
      run: async ({ page }) => {
        await switchSection(page, 'todos');
        const panel = page.locator('#sh-section-panel-todos');
        await openNewTodoModal(page);
        await panel.getByPlaceholder('Add a task...', { exact: true }).fill('Commute ride');
        await submitTodoModal(page, { waitForClose: true });
        await expect(panel.getByText('Commute ride', { exact: true }).first()).toBeVisible();
      },
    },
    {
      name: 'go offline and create/edit/delete across todos, habits and calories',
      run: async ({ page }) => {
        await setOffline(page, true);

        // todos: create then complete (update) — must dedupe to one record.
        await switchSection(page, 'todos');
        const todosPanel = page.locator('#sh-section-panel-todos');
        await openNewTodoModal(page);
        await todosPanel.getByPlaceholder('Add a task...', { exact: true }).fill('Draft reply');
        await submitTodoModal(page, { waitForClose: true });
        await expect(todosPanel.getByText('Draft reply', { exact: true }).first()).toBeVisible();
        const draftCheckbox = todosPanel.getByRole('checkbox', {
          name: 'Complete Draft reply',
          exact: true,
        });
        await draftCheckbox.click();
        // Completion moves the row from the open Today tab into Completed.
        await expect(draftCheckbox).toHaveCount(0, { timeout: 10_000 });

        // habits: create then delete — must dedupe to one delete record.
        await switchSection(page, 'habits');
        const habitsPanel = page.locator('#sh-section-panel-habits');
        await habitsPanel.getByRole('button', { name: 'New Habit', exact: true }).first().click();
        await page.getByLabel('Habit name').fill('Stretch');
        await page.getByLabel('Daily target value').fill('1');
        await page.getByRole('button', { name: 'Create Habit', exact: true }).click();
        await expect(habitsPanel.getByText('Stretch', { exact: true }).first()).toBeVisible({
          timeout: 15_000,
        });
        await habitsPanel
          .getByRole('button', { name: /^Open Stretch details\./ })
          .first()
          .click();
        await page.getByRole('button', { name: 'Remove', exact: true }).click();
        await page.getByRole('button', { name: 'Remove Habit', exact: true }).click();
        await expect(habitsPanel.getByText('Stretch', { exact: true })).toHaveCount(0, {
          timeout: 15_000,
        });

        // calories: create an entry.
        await switchSection(page, 'calories');
        await fillCaloriesMacros(page, 'Trail mix', '10', '20', '8', '4');
        await clickCaloriesAddEntry(page);
        await expect(
          page
            .locator('#sh-section-panel-calories')
            .getByText('Trail mix', { exact: true })
            .first(),
        ).toBeVisible({ timeout: 15_000 });
      },
    },
    {
      name: 'offline: outbox grew to one record per (entity, id) and persisted durably',
      run: async ({ page }) => {
        // Chromium's offline emulation blocks a new document navigation even
        // when the navigation's resources are fulfilled by Playwright routes.
        // Enter the harness while online, then take the context offline while
        // the already-loaded harness owns the page. Its worker and OPFS reads
        // are local, so this still asserts the offline outbox state without
        // allowing the app's 30s flush interval to run.
        await setOffline(page, false);
        const { rideId, draftId, stretchId, trailId } = await fetchJourneyIds(page);
        const mealRows = await queryRows(
          page,
          "SELECT id FROM saved_meals WHERE food_name = 'Trail mix'",
        );
        const mealId = String(mealRows[0]?.id ?? '');
        await setOffline(page, true);
        await expectOutboxRecords(page, [
          { entity: 'todos', id: rideId, operation: 'create' },
          // create → complete deduped to a single 'update' record
          { entity: 'todos', id: draftId, operation: 'update' },
          // create → delete deduped to a single 'delete' record
          { entity: 'habits', id: stretchId, operation: 'delete' },
          { entity: 'calorie_entries', id: trailId, operation: 'create' },
          // Backup Completeness V2: the entry's saved-meal maintenance
          // enqueues a durable intent of its own.
          { entity: 'saved_meals', id: mealId, operation: 'create' },
        ]);
        await expectRows(
          page,
          "SELECT completed, deleted_at FROM todos WHERE title = 'Draft reply'",
          (rows) => {
            expect(rows).toHaveLength(1);
            expect(rows[0].completed).toBe(1);
            expect(rows[0].deleted_at).toBeNull();
          },
        );
        await expectRows(page, "SELECT deleted_at FROM habits WHERE name = 'Stretch'", (rows) => {
          expect(rows).toHaveLength(1);
          expect(rows[0].deleted_at).not.toBeNull(); // soft delete keeps the row
        });
        await expectRows(
          page,
          "SELECT food_name FROM calorie_entries WHERE food_name = 'Trail mix' AND deleted_at IS NULL",
          (rows) => {
            expect(rows).toHaveLength(1);
          },
        );
      },
    },
    {
      name: 'full reload: durable sync_outbox survived (hydrate restored it)',
      run: async ({ page }) => {
        // Page is on the DB harness (no app mounted): going online here is safe
        // — the NetInfo reconnect flush lives in AppProviders on the app page
        // and cannot fire from the harness document, so the outbox is not
        // cleared before the reload.
        await setOffline(page, false);
        await returnToApp(page); // full reload; hydrate() must restore the outbox
        const { rideId, draftId, stretchId, trailId } = await fetchJourneyIds(page);
        const mealRows = await queryRows(
          page,
          "SELECT id FROM saved_meals WHERE food_name = 'Trail mix'",
        );
        const mealId = String(mealRows[0]?.id ?? '');
        await expectOutboxRecords(page, [
          { entity: 'todos', id: rideId, operation: 'create' },
          { entity: 'todos', id: draftId, operation: 'update' },
          { entity: 'habits', id: stretchId, operation: 'delete' },
          { entity: 'calorie_entries', id: trailId, operation: 'create' },
          // Backup Completeness V2: the saved-meal intent survives reload too.
          { entity: 'saved_meals', id: mealId, operation: 'create' },
        ]);
        // Surviving surfaces agree with the surviving outbox after reload.
        await returnToApp(page);
        await switchSection(page, 'todos');
        const todosPanel = page.locator('#sh-section-panel-todos');
        await expect(todosPanel.getByText('Commute ride', { exact: true }).first()).toBeVisible();
        // Completed todos live behind the Completed filter chip on a fresh
        // mount; switch to it to confirm the completed row came back too.
        await todosPanel
          .getByRole('button', { name: /^Completed\b/i })
          .first()
          .click();
        await expect(todosPanel.getByText('Draft reply', { exact: true }).first()).toBeVisible();
        await switchSection(page, 'habits');
        await expect(
          page.locator('#sh-section-panel-habits').getByText('Stretch', { exact: true }),
        ).toHaveCount(0);
        await switchSection(page, 'calories');
        await expect(
          page
            .locator('#sh-section-panel-calories')
            .getByText('Trail mix', { exact: true })
            .first(),
        ).toBeVisible();
      },
    },
    {
      name: 'reconnect: each outbox record is pushed exactly once',
      run: async ({ page }) => {
        // Runtime-gated (mirroring J4/J5): the push needs a Supabase boundary.
        // Standard dist/ bundles no Supabase env, so `supabase` is null and a
        // flush no-ops — records would be DROPPED, which is not a push and must
        // not be asserted as one. The journeys-sync project (OpenSpec task
        // 6.1a/Q5, `npm run e2e:sync`) serves the dummy-Supabase `dist-sync/`
        // build, where this step runs for real; on the standard build it shows
        // as fixme naming the lane.
        test.fixme(
          !remoteBoundaryDetected,
          'no Supabase boundary in this build — the reconnect-push assertion runs in the journeys-sync lane against the dist-sync/ build (task 6.1a / Q5)',
        );

        // --- Decided-contract body (runs on the dist-sync lane) ---
        // Swap the withholding route for a success route: count every REST
        // upsert so "exactly once" is observable at the network boundary.
        // Auth stays 400 (supabase-js retries 5xx, not 4xx) so bootstrap and
        // any incidental load stay fast/deterministic.
        const pushed: { entity: string; id: string; userId: unknown }[] = [];
        const handler2 = async (route: import('@playwright/test').Route) => {
          const req = route.request();
          const method = req.method();
          if (method === 'OPTIONS') {
            return route.fulfill({
              status: 204,
              headers: {
                'access-control-allow-origin': '*',
                'access-control-allow-headers': '*',
                'access-control-allow-methods': 'GET, POST, PATCH, DELETE, PUT, OPTIONS',
                'access-control-expose-headers': 'content-range',
              },
            });
          }
          if (req.url().includes('/auth/v1/')) {
            return fulfillDummySupabaseAuth(route);
          }
          if (await generationRemote.handle(route, DUMMY_SUPABASE_USER_ID)) return;
          if (await generationRemote.handleReadBack(route, DUMMY_SUPABASE_USER_ID)) return;
          const entity = new URL(req.url()).pathname.match(/^\/rest\/v1\/([a-z_]+)$/)?.[1];
          const isSyntheticBackupEntity =
            entity === 'user_backup_settings' || entity === 'backup_manifest';
          if (!entity || (!generationRemote.isDataEntity(entity) && !isSyntheticBackupEntity)) {
            return route.fulfill({
              status: 404,
              contentType: 'application/json',
              body: '{"error":"unknown dummy route"}',
            });
          }
          if (method === 'POST' && entity && generationRemote.isDataEntity(entity))
            generationRemote.recordWrite(entity, req.postDataJSON(), DUMMY_SUPABASE_USER_ID);
          const match = req.url().match(/\/rest\/v1\/(todos|habits|calorie_entries)\?/);
          if (req.method() === 'POST' && match) {
            const body = req.postDataJSON();
            for (const row of Array.isArray(body) ? body : [body]) {
              if (row && typeof row.id === 'string') {
                pushed.push({ entity: match[1], id: row.id, userId: row.user_id });
              }
            }
          }
          await route.fulfill({
            status: 200,
            headers: {
              'access-control-allow-origin': '*',
              'access-control-expose-headers': 'content-range',
              'content-range': '0-0/*',
            },
            contentType: 'application/json',
            body: '[]',
          });
        };
        await page.unroute('**/*.supabase.co/**').catch(() => {});
        await page
          .context()
          .unroute('**/*.supabase.co/**')
          .catch(() => {});
        await page.context().route('**/*.supabase.co/**', handler2);

        // The page is on the app (calories) from step 5. Force one
        // deterministic opportunistic flush: NetInfo's web module listens to
        // `navigator.connection`'s `change` event (in headless Chromium the
        // window offline/online events from context.setOffline do not reach
        // it — same finding as J4), so toggle offline→online and dispatch the
        // change event the listener is actually bound to.
        await setOffline(page, true);
        await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
        await setOffline(page, false);
        await page.evaluate(() => {
          const nav = navigator as unknown as {
            connection?: { dispatchEvent(ev: Event): boolean };
            mozConnection?: { dispatchEvent(ev: Event): boolean };
            webkitConnection?: { dispatchEvent(ev: Event): boolean };
          };
          const conn = nav.connection ?? nav.mozConnection ?? nav.webkitConnection;
          if (conn) conn.dispatchEvent(new Event('change'));
          window.dispatchEvent(new Event('online'));
        });
        // Let the network boundary tell us the flush completed before
        // navigating to the DB harness. Navigating away mid-push would abort
        // the in-flight upsert and requeue instead of draining.
        await expect.poll(() => pushed.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(4);

        const { rideId, draftId, stretchId, trailId } = await fetchJourneyIds(page);
        const expected = [
          { entity: 'todos', id: rideId },
          { entity: 'todos', id: draftId },
          { entity: 'habits', id: stretchId },
          { entity: 'calorie_entries', id: trailId },
        ];

        // Reconnect → NetInfo fires isConnected → opportunistic flush. Each
        // record must be delivered exactly once and the outbox must drain
        // (status cleared; no record left pending).
        await expect(async () => {
          const rows = await queryRows(
            page,
            `SELECT entity, id, updated_at AS updatedAt, operation
             FROM sync_outbox
             ORDER BY revision ASC`,
          );
          return rows.length === 0;
        }).toPass({ timeout: 15_000 });

        for (const exp of expected) {
          const hits = pushed.filter((p) => p.entity === exp.entity && p.id === exp.id);
          expect(hits, `pushed ${exp.entity}:${exp.id} exactly once`).toHaveLength(1);
        }

        expect(pushed.every((entry) => entry.userId === DUMMY_SUPABASE_USER_ID)).toBe(true);
      },
    },
  ],
});
