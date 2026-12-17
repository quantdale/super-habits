import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire('d:/Documents/tryPython/superhabits/package.json');
const { chromium } = require('playwright');

const SCRATCH = 'C:/Users/palac/.gemini/antigravity/brain/7a80fa79-bb7c-435e-8ef9-1344a02a6a26/scratch';
const bundlePath = path.join(SCRATCH, 'render_harness.js');
const outDir = path.join(SCRATCH, 'baseline_renders');
fs.mkdirSync(outDir, { recursive: true });

const html = `<!doctype html><html><body><script src="/bundle.js"></script></body></html>`;
const server = http.createServer((req, res) => {
  if (req.url === '/bundle.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript' });
    fs.createReadStream(bundlePath).pipe(res);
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

const EXERCISES = [
  { id: 'cardio_run', radius: 3.1, focusY: 0.95 },
  { id: 'mountain_climber', radius: 2.9, focusY: 0.45 },
  { id: 'burpee', radius: 3.4, focusY: 0.85 },
  { id: 'worlds_greatest_stretch', radius: 2.8, focusY: 0.55 },
];

const ANGLES = [
  { name: 'side', theta: Math.PI / 2, phi: 1.38 },
  { name: '3q', theta: 0.65, phi: 1.25 },
  { name: 'front', theta: 0.0, phi: 1.38 },
];

const N_FRAMES = 8;

for (const ex of EXERCISES) {
  for (const ang of ANGLES) {
    const dir = path.join(outDir, `${ex.id}_${ang.name}`);
    fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < N_FRAMES; i++) {
      const c = i / N_FRAMES;
      const dataUrl = await page.evaluate(
        ({ id, c, theta, phi, radius, focusY }) =>
          window.renderExerciseFrame(id, c, theta, phi, radius, focusY),
        { id: ex.id, c, theta: ang.theta, phi: ang.phi, radius: ex.radius, focusY: ex.focusY },
      );
      const buf = Buffer.from(dataUrl.split(',')[1], 'base64');
      fs.writeFileSync(path.join(dir, `f_${String(i).padStart(2, '0')}.png`), buf);
    }
  }
  console.log(`Rendered ${ex.id}`);
}

await browser.close();
server.close();
