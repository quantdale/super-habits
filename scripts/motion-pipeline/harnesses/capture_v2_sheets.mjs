import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('d:/Documents/tryPython/superhabits/package.json');
const { chromium } = require('playwright');

const SCRATCH = 'C:/Users/palac/.gemini/antigravity/brain/7a80fa79-bb7c-435e-8ef9-1344a02a6a26/scratch';
const bundlePath = path.join(SCRATCH, 'render_glb_harness.js');
const glbDir = path.join(SCRATCH, 'v2_glbs');
const outDir = path.join(SCRATCH, 'v2_renders');
fs.mkdirSync(outDir, { recursive: true });

const html = `<!doctype html><html><body><script src="/bundle.js"></script></body></html>`;
const server = http.createServer((req, res) => {
  if (req.url === '/bundle.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript' });
    fs.createReadStream(bundlePath).pipe(res);
  } else if (req.url.startsWith('/glb/')) {
    const f = path.join(glbDir, path.basename(req.url));
    if (fs.existsSync(f)) {
      res.writeHead(200, { 'Content-Type': 'model/gltf-binary' });
      fs.createReadStream(f).pipe(res);
    } else {
      res.writeHead(404);
      res.end('Not found');
    }
  } else {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(html);
  }
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 384, height: 384 } });
await page.goto(`http://127.0.0.1:${port}/`);
await page.waitForFunction(() => window.__READY__ === true, null, { timeout: 20000 });

const JOBS = [
  { name: 'cardio_run_v2', file: 'cardio_run_v2.glb', equip: 'treadmill', radius: 3.1, focusY: 0.95 },
  { name: 'burpee_v2', file: 'burpee_v2.glb', equip: 'floorMat', radius: 3.45, focusY: 0.85 },
  { name: 'mountain_climber_v2', file: 'mountain_climber_v2.glb', equip: 'floorMat', radius: 2.95, focusY: 0.45 },
  { name: 'worlds_greatest_stretch_v2', file: 'worlds_greatest_stretch_v2.glb', equip: 'floorMat', radius: 3.1, focusY: 0.65 },
];

const ANGLES = [
  { name: 'side', theta: Math.PI / 2, phi: 1.38 },
  { name: '3q', theta: 0.72, phi: 1.24 },
  { name: 'front', theta: 0.0, phi: 1.38 },
  { name: 'rear', theta: Math.PI, phi: 1.35 },
];

const N_FRAMES = 8;
for (const job of JOBS) {
  for (const ang of ANGLES) {
    const dir = path.join(outDir, `${job.name}_${ang.name}`);
    fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < N_FRAMES; i++) {
      const c = i / N_FRAMES;
      const dataUrl = await page.evaluate(
        ({ url, equip, c, theta, phi, radius, focusY }) =>
          window.loadAndRenderGLB(url, equip, c, theta, phi, radius, focusY, []),
        {
          url: `/glb/${job.file}`,
          equip: job.equip,
          c,
          theta: ang.theta,
          phi: ang.phi,
          radius: job.radius,
          focusY: job.focusY,
        },
      );
      fs.writeFileSync(
        path.join(dir, `f_${String(i).padStart(2, '0')}.png`),
        Buffer.from(dataUrl.split(',')[1], 'base64'),
      );
    }
  }
  console.log(`Rendered ${job.name}`);
}

await browser.close();
server.close();
