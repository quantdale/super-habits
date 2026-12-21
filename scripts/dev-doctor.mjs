import {
  accessSync,
  constants as fsConstants,
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const PROBE_TIMEOUT_MS = 15_000;

function readPackageEngines() {
  try {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
    return pkg.engines ?? {};
  } catch {
    return {};
  }
}

function parseSemver(raw) {
  const match = String(raw ?? '')
    .trim()
    .match(/^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2] ?? 0), Number(match[3] ?? 0)];
}

function compareSemver(a, b) {
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

function satisfiesSimpleRange(versionRaw, rangeRaw) {
  const version = parseSemver(versionRaw);
  if (!version) return false;
  const comparators = String(rangeRaw ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (comparators.length === 0) return true;
  for (const comparator of comparators) {
    const match = comparator.match(/^(>=|<=|>|<|=)?(.+)$/);
    if (!match) return false;
    const op = match[1] ?? '=';
    const target = parseSemver(match[2]);
    if (!target) return false;
    const cmp = compareSemver(version, target);
    if (op === '>=' && !(cmp >= 0)) return false;
    if (op === '>' && !(cmp > 0)) return false;
    if (op === '<=' && !(cmp <= 0)) return false;
    if (op === '<' && !(cmp < 0)) return false;
    if (op === '=' && !(cmp === 0)) return false;
  }
  return true;
}

function getPathDirs() {
  const raw =
    process.platform === 'win32'
      ? (process.env.PATH ?? process.env.Path ?? '')
      : (process.env.PATH ?? '');
  return raw
    .split(path.delimiter)
    .map((entry) => entry.trim().replace(/^"(.*)"$/, '$1'))
    .filter(Boolean);
}

const PATH_DIRS = getPathDirs();

function isExecutableFile(filePath) {
  try {
    if (!statSync(filePath).isFile()) return false;
    if (process.platform !== 'win32') {
      accessSync(filePath, fsConstants.X_OK);
    }
    return true;
  } catch {
    return false;
  }
}

function commandPath(command) {
  const candidates =
    process.platform === 'win32'
      ? [`${command}.cmd`, `${command}.exe`, `${command}.bat`, command]
      : [command];
  for (const dir of PATH_DIRS) {
    for (const candidate of candidates) {
      const fullPath = path.join(dir, candidate);
      if (isExecutableFile(fullPath)) return fullPath;
    }
  }
  return null;
}

function runAsync(command, args = [], resolvedPath = commandPath(command)) {
  const executable = resolvedPath ?? command;
  return new Promise((resolve) => {
    const useShell = process.platform === 'win32' && /\.(cmd|bat|ps1)$/i.test(executable);
    const child = useShell
      ? spawn(process.env.ComSpec ?? 'cmd.exe', ['/d', '/c', command, ...args], {
          stdio: ['ignore', 'pipe', 'pipe'],
          windowsHide: true,
        })
      : spawn(executable, args, {
          stdio: ['ignore', 'pipe', 'pipe'],
          windowsHide: true,
        });
    let stdout = '';
    let stderr = '';
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      child.kill();
      finish({ status: 1, stdout, stderr: `${stderr}\ntimed out after ${PROBE_TIMEOUT_MS}ms` });
    }, PROBE_TIMEOUT_MS);
    child.stdout?.setEncoding('utf8');
    child.stderr?.setEncoding('utf8');
    child.stdout?.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr?.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('error', (error) => {
      finish({ status: 1, stdout, stderr: stderr || error.message });
    });
    child.on('close', (code) => {
      finish({ status: code ?? 1, stdout, stderr });
    });
  });
}

function outputOf(result) {
  return `${result.stdout ?? ''}${result.stderr ?? ''}`.trim().split(/\r?\n/)[0] ?? '';
}

function entry(status, name, detail, required = false) {
  return { status, name, detail, required };
}

async function checkCommand(name, command, args, { required = false, optional = false } = {}) {
  const resolved = commandPath(command);
  if (!resolved) {
    return entry(optional ? 'OPTIONAL' : 'MISSING', name, `${command} is not on PATH`, required);
  }
  const result = await runAsync(command, args, resolved);
  if (result.status === 0) {
    return entry('PASS', name, outputOf(result) || 'available', required);
  }
  return entry('ENVIRONMENT', name, `${command} did not return a usable version`, required);
}

function readMaestroJarVersion(resolved) {
  const candidateLibDirs = [
    path.resolve(path.dirname(resolved), '..', 'lib'),
    path.join(os.homedir(), '.maestro', 'lib'),
  ];
  for (const libDir of candidateLibDirs) {
    if (!existsSync(libDir)) continue;
    try {
      for (const file of readdirSync(libDir)) {
        const match = file.match(/^maestro-cli-(.+)\.jar$/i);
        if (match) return match[1];
      }
    } catch {
      // ignore unreadable directory and fall back to CLI execution
    }
  }
  return null;
}

async function checkMaestro() {
  const resolved = commandPath('maestro');
  if (!resolved) {
    return entry('OPTIONAL', 'Maestro', 'maestro is not on PATH', false);
  }
  const jarVersion = readMaestroJarVersion(resolved);
  if (jarVersion) {
    return entry('PASS', 'Maestro', jarVersion, false);
  }
  const result = await runAsync('maestro', ['--version'], resolved);
  if (result.status === 0) {
    return entry('PASS', 'Maestro', outputOf(result) || 'available', false);
  }
  return entry('ENVIRONMENT', 'Maestro', 'maestro did not return a usable version', false);
}

function findWindowsNode22Dir() {
  if (process.platform !== 'win32') return null;
  const localAppData = process.env.LOCALAPPDATA;
  if (!localAppData) return null;
  const toolsDir = path.join(localAppData, 'tools');
  if (!existsSync(toolsDir)) return null;
  try {
    const candidates = readdirSync(toolsDir)
      .filter((name) => /^node-v22/i.test(name))
      .map((name) => path.join(toolsDir, name))
      .filter((dir) => existsSync(path.join(dir, 'node.exe')))
      .sort()
      .reverse();
    return candidates[0] ?? null;
  } catch {
    return null;
  }
}

function windowsNodeRemediation() {
  const dir = findWindowsNode22Dir();
  if (!dir) return '';
  return ` — PowerShell fix: $env:PATH = "${dir};$env:PATH"`;
}

async function checkNpm(npmRange) {
  const resolved = commandPath('npm');
  if (!resolved) {
    return entry('MISSING', 'npm', 'npm is not on PATH', true);
  }
  const result = await runAsync('npm', ['--version'], resolved);
  if (result.status !== 0) {
    return entry('ENVIRONMENT', 'npm', 'npm did not return a usable version', true);
  }
  const version = outputOf(result);
  if (npmRange && !satisfiesSimpleRange(version, npmRange)) {
    return entry(
      'ENVIRONMENT',
      'npm',
      `${version}; npm ${npmRange} is required (see package.json engines.npm)${windowsNodeRemediation()}`,
      true,
    );
  }
  return entry(
    'PASS',
    'npm',
    npmRange ? `${version} (${npmRange} supported)` : version || 'available',
    true,
  );
}

function readLocalPackageVersion(packageNames) {
  for (const pkgName of packageNames) {
    const pkgJsonPath = path.join('node_modules', ...pkgName.split('/'), 'package.json');
    if (!existsSync(pkgJsonPath)) continue;
    try {
      const pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf8'));
      if (typeof pkg.version === 'string' && pkg.version.trim()) {
        return pkg.version.trim();
      }
    } catch {
      // fall through to next candidate or CLI fallback
    }
  }
  return null;
}

function hasLocalBin(binName) {
  if (process.platform === 'win32') {
    return (
      existsSync(path.join('node_modules', '.bin', `${binName}.cmd`)) ||
      existsSync(path.join('node_modules', '.bin', `${binName}.exe`)) ||
      existsSync(path.join('node_modules', '.bin', binName))
    );
  }
  return existsSync(path.join('node_modules', '.bin', binName));
}

async function checkLocalCli(name, binName, packageNames, args = ['--version']) {
  if (!existsSync('node_modules')) {
    return entry('MISSING', name, 'node_modules is absent; run npm ci', true);
  }
  if (hasLocalBin(binName)) {
    const version = readLocalPackageVersion(packageNames);
    if (version) {
      return entry('PASS', name, version, true);
    }
  }
  const resolvedNpx = commandPath('npx');
  if (!resolvedNpx) {
    return entry('MISSING', name, `${binName} is not available from node_modules`, true);
  }
  const result = await runAsync('npx', ['--no-install', binName, ...args], resolvedNpx);
  if (result.status === 0) {
    return entry('PASS', name, outputOf(result) || 'available from node_modules', true);
  }
  return entry('MISSING', name, `${binName} is not available from node_modules`, true);
}

async function checkDependencies() {
  if (!existsSync('node_modules')) {
    return entry('MISSING', 'Dependencies', 'node_modules is absent; run npm ci', true);
  }
  const resolvedNpm = commandPath('npm');
  if (!resolvedNpm) {
    return entry('MISSING', 'Dependencies', 'npm is not on PATH', true);
  }
  const result = await runAsync(
    'npm',
    ['ls', '--depth=0', '--ignore-scripts', '--json'],
    resolvedNpm,
  );
  return entry(
    result.status === 0 ? 'PASS' : 'MISSING',
    'Dependencies',
    result.status === 0
      ? 'top-level dependency tree is complete'
      : 'npm ls found missing or invalid packages; run npm ci',
    true,
  );
}

function checkPlaywrightChromium() {
  try {
    const { chromium } = require('@playwright/test');
    const executable = chromium.executablePath();
    return entry(
      existsSync(executable) ? 'PASS' : 'MISSING',
      'Playwright Chromium',
      existsSync(executable)
        ? 'browser executable is installed'
        : 'browser executable is missing; run npx playwright install chromium',
      true,
    );
  } catch {
    return entry('MISSING', 'Playwright Chromium', 'Playwright is not installed; run npm ci', true);
  }
}

async function isPortAvailable(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.listen(port, '127.0.0.1', () => {
      server.close(() => resolve(true));
    });
  });
}

async function checkPort(port) {
  const available = await isPortAvailable(port);
  return entry(
    available ? 'PASS' : 'ENVIRONMENT',
    `Port ${port}`,
    available ? 'available' : 'already in use; choose another port with E2E_PORT when needed',
  );
}

console.log('super-habits development doctor (read-only)');
console.log(`Platform: ${process.platform} ${process.arch}`);

const engines = readPackageEngines();
const nodeRange = engines.node;
const supportedNode = satisfiesSimpleRange(process.versions.node, nodeRange);
const nodeResult = supportedNode
  ? entry(
      'PASS',
      'Node.js',
      nodeRange
        ? `v${process.versions.node} (${nodeRange} supported)`
        : `v${process.versions.node}`,
      true,
    )
  : entry(
      'ENVIRONMENT',
      'Node.js',
      `v${process.versions.node}; Node.js ${nodeRange} is required (see .nvmrc and package.json engines.node)${windowsNodeRemediation()}`,
      true,
    );

const lockfileResult = existsSync('package-lock.json')
  ? entry('PASS', 'package-lock.json', 'present; npm ci can reproduce dependencies', true)
  : entry(
      'MISSING',
      'package-lock.json',
      'lockfile is absent; clone the complete repository',
      true,
    );

const androidSdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
const androidSdkResult = androidSdk
  ? entry('PASS', 'Android SDK path', 'ANDROID_HOME/ANDROID_SDK_ROOT is set (value hidden)')
  : entry(
      'OPTIONAL',
      'Android SDK path',
      'set ANDROID_HOME or ANDROID_SDK_ROOT for local Android builds',
    );

const ambientSupabaseEnv = Object.keys(process.env).some(
  (key) => key.startsWith('EXPO_PUBLIC_SUPABASE_') && Boolean(process.env[key]),
);
const hermeticSupabaseWarning =
  'warning: unset ambient EXPO_PUBLIC_SUPABASE_* before running hermetic build:e2e, qa:journeys, or qa:full';
const supabaseConfigured = Boolean(
  process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
);
const oneSupabaseValue = Boolean(
  process.env.EXPO_PUBLIC_SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
);
const supabaseEnvResult = supabaseConfigured
  ? entry(
      'PASS',
      'Optional Supabase client env',
      `URL and anon key are present (values hidden); ${hermeticSupabaseWarning}`,
    )
  : oneSupabaseValue
    ? entry(
        'OPTIONAL',
        'Optional Supabase client env',
        `URL and anon key must be supplied together; ${hermeticSupabaseWarning}`,
      )
    : ambientSupabaseEnv
      ? entry(
          'OPTIONAL',
          'Optional Supabase client env',
          `ambient EXPO_PUBLIC_SUPABASE_* var(s) present (values hidden); ${hermeticSupabaseWarning}`,
        )
      : entry('OPTIONAL', 'Optional Supabase client env', 'unset; local-only mode is supported');

const results = await Promise.all([
  Promise.resolve(nodeResult),
  checkNpm(engines.npm ?? '>=10.9.0 <11'),
  checkCommand('Git', 'git', ['--version'], { required: true }),
  Promise.resolve(lockfileResult),
  checkDependencies(),
  checkLocalCli('Expo CLI', 'expo', ['@expo/cli', 'expo']),
  checkLocalCli('TypeScript', 'tsc', ['typescript']),
  checkLocalCli('ESLint CLI', 'eslint', ['eslint']),
  checkLocalCli('Vitest', 'vitest', ['vitest']),
  checkLocalCli('Playwright CLI', 'playwright', ['@playwright/test', 'playwright']),
  checkLocalCli('OpenSpec CLI', 'openspec', ['@fission-ai/openspec']),
  Promise.resolve(checkPlaywrightChromium()),
  checkCommand('Deno (edge-function check)', 'deno', ['--version'], { optional: true }),
  checkCommand('JDK', 'java', ['-version'], { optional: true }),
  checkCommand('Android adb', 'adb', ['version'], { optional: true }),
  checkCommand('Android emulator', 'emulator', ['-version'], { optional: true }),
  checkMaestro(),
  checkCommand('EAS CLI', 'eas', ['--version'], { optional: true }),
  checkCommand('Supabase CLI', 'supabase', ['--version'], { optional: true }),
  Promise.resolve(androidSdkResult),
  Promise.resolve(supabaseEnvResult),
  checkPort(8081),
  checkPort(8082),
]);

for (const result of results) {
  console.log(`${result.status.padEnd(11)} ${result.name}: ${result.detail}`);
}

const blocking = results.filter((result) => result.required && result.status !== 'PASS');
console.log('');
if (blocking.length === 0) {
  console.log('Doctor result: PASS (optional native/cloud capabilities are reported above).');
} else {
  console.log(
    `Doctor result: MISSING/ENVIRONMENT (${blocking.length} required check(s) need attention).`,
  );
  process.exitCode = 1;
}
