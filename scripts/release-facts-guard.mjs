// @ts-nocheck
/**
 * Release-facts guard: verifies that `public/sw.js` carries the generated
 * `__SUPERHABITS_CACHE_VERSION__` token (not a hand-maintained numeric version)
 * and that `scripts/build-dist-web.mjs` injects and verifies the content-derived
 * shell revision on every production export.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();

/** Export lanes that must inject the shared shell revision. */
export const SHELL_REVISION_LANES = ['scripts/build-dist-web.mjs'];

export function checkWorkerTemplate(source) {
  const problems = [];
  if (!source.includes("const CACHE_VERSION = '__SUPERHABITS_CACHE_VERSION__';")) {
    problems.push(
      'public/sw.js does not declare CACHE_VERSION from __SUPERHABITS_CACHE_VERSION__; ' +
        'a hand-maintained version strands existing clients on the old precached shell.',
    );
  }
  if (/const CACHE_VERSION = 'v\d+';/.test(source)) {
    problems.push(
      'public/sw.js carries a hand-maintained numeric CACHE_VERSION; the revision must be generated.',
    );
  }
  return problems;
}

export function checkLanesInjection(laneSources) {
  const problems = [];
  for (const [file, source] of Object.entries(laneSources)) {
    if (!source.includes('applyShellRevision')) {
      problems.push(`${file} does not call applyShellRevision(), so its worker carries no revision.`);
    }
    if (!source.includes('assertRevisionIsContentDerived')) {
      problems.push(
        `${file} does not call assertRevisionIsContentDerived(), so a broken revision ships silently.`,
      );
    }
  }
  return problems;
}

function readIfPresent(relative) {
  try {
    return readFileSync(join(root, relative), 'utf8');
  } catch {
    return null;
  }
}

function main() {
  const problems = [];

  const worker = readIfPresent('public/sw.js');
  if (worker === null) problems.push('public/sw.js is missing.');
  else problems.push(...checkWorkerTemplate(worker));

  const laneSources = {};
  for (const lane of SHELL_REVISION_LANES) {
    const source = readIfPresent(lane);
    if (source === null) problems.push(`${lane} is missing.`);
    else laneSources[lane] = source;
  }
  problems.push(...checkLanesInjection(laneSources));

  if (problems.length > 0) {
    console.error(`release-facts-guard: FAILED — ${problems.length} problem(s):`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }
  console.log(
    `release-facts-guard: OK — worker revision is generated and ` +
      `${Object.keys(laneSources).length} export lane(s) inject and verify it.`,
  );
}

const invokedDirectly =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (invokedDirectly) main();
