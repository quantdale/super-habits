/**
 * Production web export (`npm run build:web`).
 *
 * Wraps the plain `expo export` so the PWA shell revision step runs on EVERY
 * production build.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { applyShellRevision, assertRevisionIsContentDerived } from './pwa-shell-revision.mjs';

const root = process.cwd();
const distDir = path.join(root, 'dist');

execFileSync(
  process.execPath,
  [
    path.join(root, 'node_modules', '@expo', 'cli', 'build', 'bin', 'cli'),
    'export',
    '-p',
    'web',
    '--clear',
  ],
  { cwd: root, stdio: 'inherit', env: process.env },
);

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('ABORT[build:web]: dist/index.html missing after export.');
  process.exit(1);
}

try {
  const revision = applyShellRevision({
    distDir,
    templatePath: path.join(root, 'public', 'sw.js'),
  });
  assertRevisionIsContentDerived(distDir);
  console.log(`[build:web] OK — shell revision sha-${revision} injected into dist/sw.js.`);
} catch (error) {
  console.error(`ABORT[build:web]: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
