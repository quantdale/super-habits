import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('d:/Documents/tryPython/superhabits/package.json');
const { chromium } = require('playwright');

const SCRATCH = 'C:/Users/palac/.gemini/antigravity/brain/7a80fa79-bb7c-435e-8ef9-1344a02a6a26/scratch';
const bundlePath = path.join(SCRATCH, 'render_glb_harness.js');
const glbDir = path.join(SCRATCH, 'proto_glbs');
const outDir = path.join(SCRATCH, 'proto_renders');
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
const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
await page.goto(`http://127.0.0.1:${port}/`);
await page.waitForFunction(() => window.__READY__ === true, null, { timeout: 20000 });

const TARGETS = process.argv.slice(2);
const JOBS = TARGETS.length
  ? TARGETS.map((name) => ({
      name,
      file: `${name}.glb`,
      equip: name.includes('run') ? 'treadmill' : 'floorMat',
      radius: name.includes('burpee') ? 3.4 : name.includes('run') ? 3.1 : 2.9,
      focusY: name.includes('run') ? 0.95 : name.includes('burpee') ? 0.85 : 0.5,
    }))
  : [
      { name: 'proto_mpfb_run_accad', file: 'proto_mpfb_run_accad.glb', equip: 'treadmill', radius: 3.1, focusY: 0.95 },
      { name: 'proto_mpfb_run_cmu0203', file: 'proto_mpfb_run_cmu0203.glb', equip: 'treadmill', radius: 3.1, focusY: 0.95 },
      { name: 'proto_m2m_run_accad', file: 'proto_m2m_run_accad.glb', equip: 'treadmill', radius: 3.1, focusY: 0.95 },
    ];

const ANGLES = [
  { name: 'side', theta: Math.PI / 2, phi: 1.38 },
  { name: '3q', theta: 0.65, phi: 1.25 },
  { name: 'front', theta: 0.0, phi: 1.38 },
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
          window.loadAndRenderGLB(url, equip, c, theta, phi, radius, focusY, ['quads', 'calves']),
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
