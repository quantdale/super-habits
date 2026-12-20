// Run from repository root: node --import tsx tools/motion-pipeline/inspector/serve.mjs
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { catalog, snapshot } from './catalog.mjs';

export async function start(port = 4176) {
  const files = snapshot();
  const buildResult = await build({
    entryPoints: ['tools/motion-pipeline/inspector/view.jsx'],
    write: false,
    bundle: true,
    alias: { 'react-native': 'react-native-web' },
    resolveExtensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.jsx', '.js', '.json'],
    define: { __DEV__: 'false', 'process.env.NODE_ENV': '"production"' },
  });
  const js = buildResult.outputFiles[0].contents;
  const rows = await catalog(files, js, true, process.env.SH_SKIN_REPORT);
  files.set('/app.js', js);
  files.set('/catalog.json', JSON.stringify(rows));
  files.set('/style.css', readFileSync(new URL('style.css', import.meta.url)));
  files.set(
    '/',
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Exercise Quality Inspector</title><link rel="stylesheet" href="/style.css"><div id="root">Evaluating motion…</div><script defer src="/app.js"></script></html>',
  );
  const server = createServer((req, res) => {
    const path = req.url;
    const mime =
      { '/': 'text/html', '/style.css': 'text/css', '/app.js': 'text/javascript' }[path] ??
      (path.endsWith('.json') ? 'application/json' : 'application/octet-stream');
    if (
      req.headers.host !== `127.0.0.1:${server.address().port}` ||
      req.method !== 'GET' ||
      !files.has(path)
    ) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': 'no-store',
      'Content-Security-Policy':
        "default-src 'self'; style-src 'self' 'unsafe-inline'; media-src blob:; img-src 'self' blob: data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
    });
    res.end(files.get(path));
  });
  await new Promise((resolve, reject) =>
    server.once('error', reject).listen(port, '127.0.0.1', resolve),
  );
  return server;
}
if (process.argv[1]?.endsWith('serve.mjs')) {
  await start();
  console.log('Exercise Quality Inspector: http://127.0.0.1:4176 (Ctrl+C to stop)');
}
