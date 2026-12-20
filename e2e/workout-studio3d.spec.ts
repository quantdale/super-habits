import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test, expect, type Page } from './fixtures';
import { clearDatabase } from './helpers/db';
import { goToTab } from './helpers/navigation';

type ManifestJson = {
  version?: number;
  packs?: Record<string, string>;
  exercises?: Record<
    string,
    {
      status?: string;
      packId?: string;
    }
  >;
};

const MANIFEST_PATH = path.resolve(__dirname, '..', 'public', 'studio3d', 'manifest.json');

function readV2ManifestInfo(): {
  hasMigrated: boolean;
  firstMigratedAnimId: string | null;
} {
  if (!existsSync(MANIFEST_PATH)) {
    return { hasMigrated: false, firstMigratedAnimId: null };
  }
  try {
    const parsed = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')) as ManifestJson;
    const entries = Object.entries(parsed.exercises ?? {});
    const migrated = entries.find(
      ([, v]) => v?.status === 'MIGRATED_V2' || v?.status === 'HYBRID_V2',
    );
    return {
      hasMigrated: Boolean(migrated),
      firstMigratedAnimId: migrated ? migrated[0] : null,
    };
  } catch {
    return { hasMigrated: false, firstMigratedAnimId: null };
  }
}

async function sampleCanvasColors(page: Page) {
  return page.evaluate(async () => {
    const stage = document.querySelector('[aria-label^="3D animated form demonstration of"]');
    const canvas = stage?.querySelector('canvas');
    if (!(canvas instanceof HTMLCanvasElement)) {
      return { ok: false, reason: 'canvas-missing', width: 0, height: 0, distinctColors: 0 };
    }

    // Wait two animation frames so Three.js renders into the backbuffer right before drawImage
    const readFrame = () =>
      new Promise<{
        ok: boolean;
        width: number;
        height: number;
        distinctColors: number;
        nonZeroAlpha: number;
      }>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const w = canvas.width;
            const h = canvas.height;
            if (w <= 0 || h <= 0) {
              resolve({ ok: false, width: w, height: h, distinctColors: 0, nonZeroAlpha: 0 });
              return;
            }
            const probe = document.createElement('canvas');
            const sw = 64;
            const sh = 64;
            probe.width = sw;
            probe.height = sh;
            const ctx = probe.getContext('2d');
            if (!ctx) {
              resolve({ ok: false, width: w, height: h, distinctColors: 0, nonZeroAlpha: 0 });
              return;
            }
            ctx.drawImage(canvas, 0, 0, sw, sh);
            const img = ctx.getImageData(0, 0, sw, sh).data;
            const colors = new Set<string>();
            let nonZeroAlpha = 0;
            for (let y = 2; y < sh - 2; y += 3) {
              for (let x = 2; x < sw - 2; x += 3) {
                const idx = (y * sw + x) * 4;
                const r = img[idx];
                const g = img[idx + 1];
                const b = img[idx + 2];
                const a = img[idx + 3];
                if (a > 0) nonZeroAlpha += 1;
                // Quantize slightly so subtle shading gradients register cleanly
                colors.add(`${r >> 2},${g >> 2},${b >> 2}`);
              }
            }
            resolve({
              ok: nonZeroAlpha > 0 && colors.size >= 4,
              width: w,
              height: h,
              distinctColors: colors.size,
              nonZeroAlpha,
            });
          });
        });
      });

    return readFrame();
  });
}

test.describe('Workout 3D Form Studio (Headless WebGL)', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'workout');
    await clearDatabase(page);
    await goToTab(page, 'workout');
  });

  test('keeps the skinned badge inside its stacked pane and clear of Compare on narrow screens', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByText('3D Exercise Library (256)', { exact: true }).click();
    const compare = page.getByRole('button', { name: 'Switch 3D rig to Compare', exact: true });
    await compare.click();
    const canvases = page.locator('[aria-label^="3D animated form demonstration of"] canvas');
    await expect(canvases).toHaveCount(2);
    const badge = page.getByText('SKINNED v2', { exact: true }).locator('..');
    await expect(badge).toBeVisible();
    const [baseline, skinned, label, controls] = await Promise.all([
      canvases.first().boundingBox(),
      canvases.last().boundingBox(),
      badge.boundingBox(),
      compare.locator('..').boundingBox(),
    ]);
    if (!baseline || !skinned || !label || !controls) throw new Error('Missing Compare layout');
    expect(baseline.y + baseline.height).toBeLessThanOrEqual(skinned.y);
    expect(label.y).toBeGreaterThanOrEqual(skinned.y);
    expect(label.y + label.height).toBeLessThanOrEqual(controls.y);
    expect(label.x).toBeGreaterThanOrEqual(skinned.x);
    expect(label.x + label.width).toBeLessThanOrEqual(skinned.x + skinned.width);
  });

  test('initializes live WebGL canvas, loads GLB asset, switches camera angles and playback/phase scrub controls with zero errors', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const assetResponses: { url: string; status: number }[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('response', (res) => {
      const url = res.url();
      if (url.includes('/studio3d/')) {
        assetResponses.push({ url, status: res.status() });
      }
    });

    // Open 3D Exercise Library stage inside Workout Arena
    await page.getByText(/3D Exercise Library \(256\)/).click();

    const stage = page.locator('[aria-label^="3D animated form demonstration of"]').first();
    await expect(stage).toBeVisible({ timeout: 15_000 });

    // Confirm WebGL did NOT fall back to static text
    await expect(
      page.getByText('Interactive 3D form animation renders on WebGL displays', { exact: false }),
    ).toHaveCount(0);

    const canvas = stage.locator('canvas');
    await expect(canvas).toBeVisible({ timeout: 10_000 });

    // Confirm canvas dimensions & non-blank rendered pixel variance
    await expect(async () => {
      const stats = await sampleCanvasColors(page);
      expect(stats.width).toBeGreaterThan(0);
      expect(stats.height).toBeGreaterThan(0);
      expect(stats.ok).toBe(true);
      expect(stats.distinctColors).toBeGreaterThanOrEqual(4);
    }).toPass({ timeout: 10_000 });

    // Verify forma_skinned_v2.glb was fetched with HTTP 200
    await expect(async () => {
      const glbRes = assetResponses.find((r) => r.url.includes('forma_skinned_v2.glb'));
      expect(glbRes?.status).toBe(200);
    }).toPass({ timeout: 10_000 });

    // Exercise all 4 camera angle presets
    for (const label of ['Side camera', 'Front camera', 'Rear camera', '3/4 View camera']) {
      const btn = page.getByRole('button', { name: label, exact: true });
      await btn.click();
      await expect(btn).toHaveCSS('background-color', 'rgb(189, 61, 36)');
    }

    // Exercise speed toggle (1× -> 0.5× -> 1.5× -> 1×)
    const speedBtn = page.getByRole('button', { name: 'Toggle demonstration speed', exact: true });
    await expect(speedBtn).toContainText('1×');
    await speedBtn.click();
    await expect(speedBtn).toContainText('0.5×');
    await speedBtn.click();
    await expect(speedBtn).toContainText('1.5×');
    await speedBtn.click();
    await expect(speedBtn).toContainText('1×');

    // Exercise Pause / Play toggle
    await page.getByRole('button', { name: 'Pause animation', exact: true }).click();
    await expect(page.getByText('PAUSED', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Play animation', exact: true }).click();
    await expect(page.getByText('PAUSED', { exact: true })).toHaveCount(0);

    // Exercise 4-phase timeline scrubber (locks inspect mode, then unlocks back to live play)
    const phase1Btn = page.getByRole('button', { name: /^Inspect phase 1:/ }).first();
    await phase1Btn.click();
    await expect(page.getByText(/^INSPECT:/)).toBeVisible();
    await phase1Btn.click();
    await expect(page.getByText(/^INSPECT:/)).toHaveCount(0);

    // Verify Skinned v2 | Baseline v1 | Compare when manifest.json has V2 clips
    const v2Info = readV2ManifestInfo();
    if (v2Info.hasMigrated) {
      await expect(async () => {
        const shanimRes = assetResponses.find((r) => r.url.includes('.shanim'));
        expect(shanimRes?.status).toBe(200);
      }).toPass({ timeout: 10_000 });

      const baselineBtn = page.getByRole('button', {
        name: 'Switch 3D rig to Baseline v1',
        exact: true,
      });
      const compareBtn = page.getByRole('button', {
        name: 'Switch 3D rig to Compare',
        exact: true,
      });
      const skinnedBtn = page.getByRole('button', {
        name: 'Switch 3D rig to Skinned v2',
        exact: true,
      });

      if ((await compareBtn.count()) > 0) {
        await baselineBtn.click();
        await expect(baselineBtn).toHaveCSS('background-color', 'rgba(239, 86, 59, 0.85)');

        await compareBtn.click();
        await expect(compareBtn).toHaveCSS('background-color', 'rgba(202, 246, 58, 0.9)');
        await expect(page.getByText('BASELINE v1', { exact: true })).toBeVisible();
        await expect(page.getByText('SKINNED v2', { exact: true })).toBeVisible();
        expect(
          await page.locator('[aria-label^="3D animated form demonstration of"] canvas').count(),
        ).toBeLessThanOrEqual(2);

        await skinnedBtn.click();
        await expect(skinnedBtn).toHaveCSS('background-color', 'rgba(202, 246, 58, 0.9)');
      }
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
