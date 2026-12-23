/**
 * Remove local build artifacts (all regenerable by their build scripts).
 *
 * Deletes dist/, .expo/, and .eslintcache when present; prints what was removed.
 * Safe to run anytime — every target is a gitignored output path.
 *
 * Usage:
 *   node scripts/clean.mjs
 *   npm run clean
 */
import { existsSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const TARGETS = ['dist', '.expo', '.eslintcache'];

let removed = 0;
for (const target of TARGETS) {
  const p = join(ROOT, target);
  if (existsSync(p)) {
    const isDir = statSync(p).isDirectory();
    rmSync(p, { recursive: true, force: true });
    console.log(`removed ${target}${isDir ? '/' : ''}`);
    removed += 1;
  }
}

if (removed === 0) {
  console.log('clean — nothing to remove.');
} else {
  console.log(`clean — removed ${removed} artifact${removed === 1 ? '' : 's'}.`);
}
