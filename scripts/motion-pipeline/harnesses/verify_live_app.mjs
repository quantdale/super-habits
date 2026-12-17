import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('d:/Documents/tryPython/superhabits/package.json');
const { chromium } = require('playwright');

const OUT_DIR = 'C:/Users/palac/.gemini/antigravity/brain/7a80fa79-bb7c-435e-8ef9-1344a02a6a26/scratch/live_app_verify';
fs.mkdirSync(OUT_DIR, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });

const errors = [];
const glbResponses = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
});
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
page.on('response', (res) => {
  if (res.url().includes('forma_skinned_v2.glb')) {
    glbResponses.push({ url: res.url(), status: res.status(), ct: res.headers()['content-type'] });
  }
});

await page.goto('http://localhost:8085/', { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1500);

// Navigate to Workout tab
const workoutTab = page.getByRole('tab', { name: /Workout/i }).first();
await workoutTab.click();
await page.waitForTimeout(1000);

// Open 3D Exercise Library (256)
const guideBtn = page.getByText('3D Exercise Library', { exact: false }).first();
await guideBtn.click();
await page.waitForTimeout(1200);

// Search and inspect each of the 4 experimental exercises!
const EXERCISES = [
  { query: 'Treadmill Run', slug: 'treadmill_run' },
  { query: 'Mountain Climber', slug: 'mountain_climber' },
  { query: 'Burpee', slug: 'burpee' },
  { query: "World's Greatest Stretch", slug: 'worlds_greatest_stretch' },
];

for (const ex of EXERCISES) {
  const searchInput = page.locator('input').first();
  if (await searchInput.count()) {
    await searchInput.fill(ex.query);
    await page.waitForTimeout(600);
  }
  const exCard = page.getByText(ex.query, { exact: false }).last();
  await exCard.click();
  await page.waitForTimeout(2400);

  // Capture Skinned v2 live with organic muscle heatmap!
  await page.screenshot({ path: path.join(OUT_DIR, `live_${ex.slug}_skinned.png`) });

  // Switch to Compare (Split-Screen Side-by-Side: Baseline v1 vs Skinned v2!)
  const compareBtn = page.getByRole('button', { name: /Switch 3D rig to Compare/i }).first();
  if (await compareBtn.count()) {
    await compareBtn.click();
    await page.waitForTimeout(2200);
    await page.screenshot({ path: path.join(OUT_DIR, `live_${ex.slug}_compare.png`) });
    // Switch back to Skinned v2 for next exercise
    const skinnedBtn = page.getByRole('button', { name: /Switch 3D rig to Skinned v2/i }).first();
    if (await skinnedBtn.count()) await skinnedBtn.click();
    await page.waitForTimeout(400);
  } else {
    console.log(`WARNING: Compare button not found for ${ex.query}`);
  }
  console.log(`Verified live UI for ${ex.query}`);
}

console.log('GLB responses:', JSON.stringify(glbResponses));
console.log('Errors count:', errors.length, errors);

await browser.close();
if (errors.length > 0 || glbResponses.length === 0 || glbResponses.some((r) => r.status !== 200)) {
  process.exit(1);
}
