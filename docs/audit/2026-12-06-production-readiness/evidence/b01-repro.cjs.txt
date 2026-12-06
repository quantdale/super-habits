// Disposable runtime repro for finding B-01 (audit 2026-12-06). Read-only w.r.t. the repo.
const { chromium } = require('D:/Documents/tryPython/superhabits/node_modules/playwright');
const OUT = 'D:/Documents/tryPython/_AgentArtifacts/superhabits/sessions/20261206-claude-repo-audit/';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  const out = [];
  const openSettings = async () => {
    await p.getByRole('button', { name: /settings/i }).first().click();
    await p.waitForTimeout(3000);
  };
  const state = async (label) => {
    const body = await p.locator('body').innerText();
    out.push({ label, lines: body.split('\n').filter((l) => /import|empty device|paused/i.test(l)).slice(0, 10) });
  };
  await p.goto('http://localhost:8081/');
  await p.waitForTimeout(8000);
  await openSettings();
  await state('fresh profile');
  await p.screenshot({ path: OUT + 'b01-before.png', fullPage: true });
  await p.getByText(/^Dark$/).first().click();
  await p.waitForTimeout(2500);
  await p.reload();
  await p.waitForTimeout(8000);
  await openSettings();
  await state('after tapping Dark + reload');
  await p.screenshot({ path: OUT + 'b01-after-dark.png', fullPage: true });
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
