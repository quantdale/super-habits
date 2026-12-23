/**
 * Cross-platform, speed-budgeted test runner for Super Habits.
 *
 * Tiers:
 *   tier1 (default) -> tests/unit/*.test.ts   (--experimental-test-isolation=none, sub-second)
 *   tier2 (smoke)   -> tests/smoke/*.smoke.test.ts (--experimental-test-isolation=process, real in-memory SQLite)
 *
 * Usage:
 *   node scripts/run-tests.mjs tier1 [optional file filters...]
 *   node scripts/run-tests.mjs tier2 [optional file filters...]
 *   node scripts/run-tests.mjs tier1 --verbose
 */
import { readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const args = process.argv.slice(2);
const tier = args[0] === 'tier2' ? 'tier2' : 'tier1';
const restArgs = args[0] === 'tier1' || args[0] === 'tier2' ? args.slice(1) : args;

const verbose = restArgs.includes('--verbose');
const explicitFiles = restArgs.filter((arg) => !arg.startsWith('--'));

function discoverTests(dir, suffix) {
  if (!existsSync(dir)) return [];
  const entries = readdirSync(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...discoverTests(full, suffix));
    } else if (entry.isFile() && entry.name.endsWith(suffix)) {
      results.push(full);
    }
  }
  return results.sort();
}

const files =
  explicitFiles.length > 0
    ? explicitFiles.map((file) => resolve(ROOT, file))
    : tier === 'tier1'
      ? discoverTests(join(ROOT, 'tests', 'unit'), '.test.ts')
      : discoverTests(join(ROOT, 'tests', 'smoke'), '.smoke.test.ts');

if (files.length === 0) {
  console.error(`run-tests: no test files found for ${tier}.`);
  process.exit(1);
}

const shimsUrl = pathToFileURL(join(ROOT, 'tests', 'harness', 'registerShims.mjs')).href;
const reporterUrl = pathToFileURL(join(ROOT, 'tests', 'harness', 'compactReporter.mjs')).href;

const nodeArgs = [
  '--disable-warning=ExperimentalWarning',
  '--import',
  'tsx',
  '--import',
  shimsUrl,
  '--test',
  `--experimental-test-isolation=${tier === 'tier1' ? 'none' : 'process'}`,
  '--test-reporter',
  verbose ? 'spec' : reporterUrl,
  ...files,
];

const result = spawnSync(process.execPath, nodeArgs, {
  cwd: ROOT,
  stdio: 'inherit',
  env: {
    ...process.env,
    SUPER_HABITS_TEST_TIER: tier,
  },
});

if (result.error) {
  console.error(`run-tests: failed to execute node: ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
