import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath(new URL('..', import.meta.url));
const zones = ['Asia/Manila', 'UTC', 'America/New_York', 'Pacific/Honolulu', 'Pacific/Kiritimati'];
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const testFiles = [
  'tests/time.test.ts',
  'tests/integration/dateKeys.test.ts',
  'tests/habitReminders.domain.test.ts',
];

const missingFiles = testFiles.filter((filePath) => !existsSync(resolve(rootDir, filePath)));
if (missingFiles.length > 0) {
  console.error(`[timezone] Missing required test file(s): ${missingFiles.join(', ')}`);
  process.exit(1);
}

const testArgs = ['test', '--', ...testFiles];

for (const timezone of zones) {
  console.log(`\n[timezone] ${timezone}`);
  const isWindows = process.platform === 'win32';
  const result = spawnSync(
    isWindows ? (process.env.ComSpec ?? 'cmd.exe') : npmCommand,
    isWindows ? ['/d', '/s', '/c', [npmCommand, ...testArgs].join(' ')] : testArgs,
    { cwd: rootDir, stdio: 'inherit', env: { ...process.env, TZ: timezone } },
  );
  if (result.error) {
    console.error(`[timezone] ${timezone} could not start: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`[timezone] ${timezone} failed with exit code ${result.status ?? 'unknown'}`);
    process.exit(result.status ?? 1);
  }
}

console.log(`\nTimezone matrix passed: ${zones.join(', ')}`);
