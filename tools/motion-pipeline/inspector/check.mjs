import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { start } from './serve.mjs';
const server = await start(0);
let browser;
try {
  const url = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(url + '/.env')).status, 404);
  const rows = await (await fetch(url + '/catalog.json')).json();
  assert.equal(rows.length, 256);
  assert.equal(rows.filter((r) => r.finding.includes('reference_correlation')).length, 181);
  assert.equal(rows.filter((r) => r.audit?.passed).length, 253);
  assert.ok(!JSON.stringify(rows).includes('Users\\'));
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ acceptDownloads: true });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 300));
  });
  await page.goto(url + '/#burpee');
  await page.locator('.pane b', { hasText: 'V2' }).waitFor();
  await page.getByLabel('Version').selectOption('compare');
  await page.locator('.pane b', { hasText: 'V1' }).waitFor();
  await page.getByText('+1', { exact: true }).click();
  assert.equal(await page.getByLabel('Cycle', { exact: true }).inputValue(), '1');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.waitForFunction(() => Number(document.querySelector('[aria-label=Cycle]').value) > 5);
  await page.getByText('Pause', { exact: true }).click();
  await page.getByText('Mark this frame').click();
  await page.reload();
  await page.locator('.pane b', { hasText: 'V2' }).waitFor();
  assert.match(await page.locator('textarea').inputValue(), /compare/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel('Findings').selectOption('Retained V1');
  assert.equal(await page.locator('nav button').count(), 3);
  await page.getByRole('button', { name: /Leg Press/ }).click();
  await page.locator('.pane b', { hasText: 'V1' }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log(
    'Inspector: 256 catalog / 253 kinematic passes / 181 historical correlation warnings; V2, compare, playback, notes and narrow V1 passed.',
  );
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
}
