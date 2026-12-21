import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const GIT_MAX_BUFFER = 16 * 1024 * 1024;

export const KNOWN_PLAYWRIGHT_JOURNEY_TAGS = new Set([
  '@p0',
  '@p2',
  '@p4',
  '@p5',
  '@p6',
  '@p7',
  '@smoke',
  '@sync',
  '@portable-owner',
  '@account-v1',
]);

const E2E_SPEC_PATH_REGEX =
  /^(?:e2e\/(?:.+\/)?[^/]+\.spec\.ts|simulation\/runner\/specs\/[^/]+\.spec\.ts)$/;
const JOURNEY_SPEC_PATH_REGEX = /^e2e\/journeys\/[^/]+\.spec\.ts$/;
const INTEGRATION_TEST_PATH_REGEX = /^tests\/integration\/.+\.test\.ts$/;

const INTEGRATION_EXECUTING_GATES = new Set(['qa:integration', 'test', 'qa:full']);
const BUILD_BACKED_E2E_GATES = new Set([
  'build:e2e',
  'build:e2e:sim',
  'qa:journeys',
  'qa:sync',
  'qa:simulation',
  'e2e:full',
  'qa:full',
]);

/**
 * @param {string} filePath
 * @param {string | null} [root]
 */
export function normalizeRepoPath(filePath, root = null) {
  if (typeof filePath !== 'string') return '';
  let normalized = filePath.trim().replaceAll('\\', '/');
  if (!normalized) return '';
  if (root) {
    const normalizedRoot = resolve(root).replaceAll('\\', '/').replace(/\/+$/, '');
    if (
      normalized.toLowerCase() === normalizedRoot.toLowerCase() ||
      normalized.toLowerCase().startsWith(`${normalizedRoot.toLowerCase()}/`)
    ) {
      normalized = normalized.slice(normalizedRoot.length).replace(/^\/+/, '');
    } else if (isAbsolute(filePath.trim())) {
      const rel = relative(root, filePath.trim()).replaceAll('\\', '/');
      if (rel && !rel.startsWith('../') && rel !== '..') {
        normalized = rel;
      }
    }
  }
  normalized = normalized.replace(/^(?:\.\/)+/, '').replace(/\/+$/, '');
  return normalized;
}

export function loadPackageScripts(root = process.cwd()) {
  try {
    const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
    return pkg && typeof pkg.scripts === 'object' && pkg.scripts !== null
      ? new Set(Object.keys(pkg.scripts))
      : null;
  } catch {
    return null;
  }
}

export function collectTrackedFiles(root = process.cwd()) {
  try {
    const output = execFileSync(
      'git',
      ['-c', 'core.quotepath=false', 'ls-files', '--cached', '-z'],
      {
        cwd: root,
        encoding: 'utf8',
        maxBuffer: GIT_MAX_BUFFER,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    return [
      ...new Set(
        output
          .split('\0')
          .map((file) => normalizeRepoPath(file))
          .filter((file) => Boolean(file) && existsSync(resolve(root, file))),
      ),
    ].sort();
  } catch {
    return null;
  }
}

export const CANONICAL_GATE_ORDER = [
  'qa:fast',
  'validate:themes',
  'openspec:validate',
  'brand:inventory',
  'supabase:schema:validate',
  'backup:qualify',
  'qa:integration',
  'qa:timezones',
  'build:e2e',
  'qa:journeys',
  'e2e:journeys:p0',
  'e2e:journeys',
  'e2e',
  'visual',
  'qa:sync',
  'e2e:sync',
  'build:e2e:sim',
  'e2e:simulation',
  'qa:simulation',
  'qa:full',
  'e2e:shell-upgrade',
  'qa:native:smoke',
  'qa:native:targeted',
  'qa:native:lifecycle',
  'qa:native:android',
  'qa:native:ios',
  'qa:native:provision',
];

const CANONICAL_GATE_RANK = new Map(CANONICAL_GATE_ORDER.map((gate, index) => [gate, index]));

const QA_FULL_SUBSUMED_GATES = new Set([
  'qa:integration',
  'build:e2e',
  'qa:journeys',
  'e2e:journeys',
  'e2e:journeys:p0',
  'e2e',
  'visual',
  'build:e2e:sim',
  'e2e:simulation',
  'qa:simulation',
]);

function gateOrderRank(gate) {
  const known = CANONICAL_GATE_RANK.get(gate);
  if (known !== undefined) return known;
  if (gate.startsWith('qa:native:')) return CANONICAL_GATE_ORDER.length;
  return CANONICAL_GATE_ORDER.length + 1;
}

export function normalizeGates(rawGates) {
  const gates = new Set(rawGates);
  if (gates.has('qa:full')) {
    for (const subsumed of QA_FULL_SUBSUMED_GATES) {
      gates.delete(subsumed);
    }
  }
  if (gates.has('build:e2e') && gates.has('e2e:journeys')) {
    gates.delete('qa:journeys');
    gates.delete('e2e:journeys:p0');
  }
  if (gates.has('qa:journeys')) {
    gates.delete('e2e:journeys:p0');
  }
  if (gates.has('qa:sync')) {
    gates.delete('e2e:sync');
  }
  return [...gates].sort((a, b) => gateOrderRank(a) - gateOrderRank(b));
}

function validateGatePrerequisites(gates, label, errors) {
  const hasDistBuild =
    gates.includes('build:e2e') ||
    gates.includes('qa:journeys') ||
    gates.includes('e2e:full') ||
    gates.includes('qa:full');
  const hasSimBuild =
    gates.includes('build:e2e:sim') || gates.includes('e2e:full') || gates.includes('qa:full');
  const hasSyncBuild = gates.includes('build:sync') || gates.includes('qa:sync');

  if (
    gates.includes('e2e:journeys:p0') &&
    !gates.includes('build:e2e') &&
    !gates.includes('qa:full')
  ) {
    errors.push(`${label} must use qa:journeys instead of build-less e2e:journeys:p0`);
  }
  if (gates.includes('e2e:sync') && !hasSyncBuild) {
    errors.push(`${label} must use qa:sync instead of build-less e2e:sync`);
  }
  if (gates.includes('e2e:journeys') && !hasDistBuild) {
    errors.push(`${label} references e2e:journeys without build:e2e prerequisite`);
  }
  if (gates.includes('e2e') && !hasDistBuild) {
    errors.push(`${label} references e2e without build:e2e prerequisite`);
  }
  if (gates.includes('visual') && !hasDistBuild) {
    errors.push(`${label} references visual without build:e2e prerequisite`);
  }
  if (gates.includes('e2e:simulation') && !hasSimBuild) {
    errors.push(`${label} references e2e:simulation without build:e2e:sim prerequisite`);
  }
  if (gates.includes('e2e:shell-upgrade') && !hasDistBuild) {
    errors.push(`${label} references e2e:shell-upgrade without build:e2e prerequisite`);
  }
}

export function validateImpactMap(impactMap, options = {}) {
  const errors = [];
  if (!impactMap || typeof impactMap !== 'object') {
    return ['impactMap must be an object'];
  }
  if (impactMap.schemaVersion !== 1) errors.push('schemaVersion must be 1');
  if (
    !impactMap.default ||
    !Array.isArray(impactMap.default.gates) ||
    impactMap.default.gates.length === 0
  ) {
    errors.push('default.gates must be a non-empty array');
  }
  if (!Array.isArray(impactMap.rules) || impactMap.rules.length === 0) {
    errors.push('rules must be a non-empty array');
  }

  const rawScripts =
    options.scripts !== undefined
      ? options.scripts
      : options.root
        ? loadPackageScripts(options.root)
        : null;
  const knownScripts =
    rawScripts === null
      ? null
      : rawScripts instanceof Set
        ? rawScripts
        : Array.isArray(rawScripts)
          ? new Set(rawScripts)
          : typeof rawScripts === 'object'
            ? new Set(Object.keys(rawScripts))
            : null;

  if (knownScripts === null || knownScripts.size === 0) {
    errors.push(
      'Unable to load package.json scripts (fail-closed validation requires a non-empty script inventory)',
    );
  }

  const rawTrackedFiles =
    options.trackedFiles !== undefined
      ? options.trackedFiles
      : options.root
        ? collectTrackedFiles(options.root)
        : null;
  const trackedFiles = Array.isArray(rawTrackedFiles)
    ? [...new Set(rawTrackedFiles.map((file) => normalizeRepoPath(file)).filter(Boolean))]
    : null;
  const trackedFileSet = trackedFiles && trackedFiles.length > 0 ? new Set(trackedFiles) : null;

  if (!trackedFileSet) {
    errors.push(
      'Unable to collect tracked git files (fail-closed validation requires a non-empty tracked file inventory)',
    );
  }

  if (Array.isArray(impactMap.default?.gates) && impactMap.default.gates.length > 0) {
    const seenDefaultGates = new Set();
    for (const gate of impactMap.default.gates) {
      if (typeof gate !== 'string' || gate.length === 0) {
        errors.push('default.gates entries must be non-empty strings');
        continue;
      }
      if (seenDefaultGates.has(gate)) {
        errors.push(`default.gates contains duplicate gate: ${gate}`);
      }
      seenDefaultGates.add(gate);
    }
    validateGatePrerequisites(impactMap.default.gates, 'default.gates', errors);
    if (knownScripts && knownScripts.size > 0) {
      for (const gate of impactMap.default.gates) {
        if (typeof gate === 'string' && gate.length > 0 && !knownScripts.has(gate)) {
          errors.push(`default.gates references unknown package.json script: ${gate}`);
        }
      }
    }
  }

  const allPatternRegexes = (impactMap.rules ?? []).flatMap((rule) =>
    Array.isArray(rule?.patterns)
      ? rule.patterns
          .filter((pattern) => typeof pattern === 'string' && pattern.length > 0)
          .map((pattern) => globToRegExp(pattern))
      : [],
  );

  const ids = new Set();
  for (const [index, rule] of (impactMap.rules ?? []).entries()) {
    if (!rule || typeof rule.id !== 'string' || rule.id.length === 0) {
      errors.push(`rules[${index}].id must be a non-empty string`);
      continue;
    }
    const label = `rules[${index}] (${rule.id})`;
    if (ids.has(rule.id)) errors.push(`duplicate rule id: ${rule.id}`);
    ids.add(rule.id);

    if (rule.broadRegression !== undefined && typeof rule.broadRegression !== 'boolean') {
      errors.push(`${label} broadRegression must be a boolean`);
    }

    if (!Array.isArray(rule.patterns) || rule.patterns.length === 0) {
      errors.push(`rules[${index}].patterns must be a non-empty array`);
    } else {
      const seenPatterns = new Set();
      for (const pattern of rule.patterns) {
        if (typeof pattern !== 'string' || pattern.length === 0) {
          errors.push(`${label} pattern must be a non-empty string`);
          continue;
        }
        if (seenPatterns.has(pattern)) {
          errors.push(`${label} contains duplicate pattern: ${pattern}`);
          continue;
        }
        seenPatterns.add(pattern);
        if (trackedFiles && trackedFiles.length > 0) {
          const regex = globToRegExp(pattern);
          if (!trackedFiles.some((file) => regex.test(file))) {
            errors.push(`${label} pattern matches no tracked files: ${pattern}`);
          }
        }
      }
    }

    const ruleGates = Array.isArray(rule.gates) ? rule.gates : [];
    if (!Array.isArray(rule.gates) || rule.gates.length === 0) {
      errors.push(`rules[${index}].gates must be a non-empty array`);
    } else {
      const seenGates = new Set();
      for (const gate of rule.gates) {
        if (typeof gate !== 'string' || gate.length === 0) {
          errors.push(`${label} gate must be a non-empty string`);
          continue;
        }
        if (seenGates.has(gate)) {
          errors.push(`${label} contains duplicate gate: ${gate}`);
        }
        seenGates.add(gate);
      }
      validateGatePrerequisites(rule.gates, label, errors);
      if (knownScripts && knownScripts.size > 0) {
        for (const gate of rule.gates) {
          if (typeof gate === 'string' && gate.length > 0 && !knownScripts.has(gate)) {
            errors.push(`${label} references unknown package.json script: ${gate}`);
          }
        }
      }
    }

    const hasIntegrationGate =
      rule.broadRegression === true ||
      ruleGates.some((gate) => INTEGRATION_EXECUTING_GATES.has(gate));

    if (rule.tests !== undefined) {
      if (!Array.isArray(rule.tests)) {
        errors.push(`${label} tests must be an array`);
      } else {
        const seenTests = new Set();
        for (const testPath of rule.tests) {
          if (typeof testPath !== 'string' || testPath.length === 0) {
            errors.push(`${label} test entry must be a non-empty string`);
            continue;
          }
          if (seenTests.has(testPath)) {
            errors.push(`${label} contains duplicate test entry: ${testPath}`);
            continue;
          }
          seenTests.add(testPath);
          if (/[*?[{]/.test(testPath)) {
            errors.push(`${label} test entry must not contain glob wildcards: ${testPath}`);
            continue;
          }
          let isTracked = true;
          if (trackedFileSet) {
            if (!trackedFileSet.has(testPath)) {
              errors.push(`${label} test entry is not a tracked file: ${testPath}`);
              isTracked = false;
            }
          }
          if (isTracked && options.root && options.trackedFiles === undefined) {
            const resolvedTestPath = resolve(options.root, testPath);
            if (!existsSync(resolvedTestPath) || !statSync(resolvedTestPath).isFile()) {
              errors.push(`${label} test entry references missing file: ${testPath}`);
              isTracked = false;
            }
          }
          if (
            isTracked &&
            allPatternRegexes.length > 0 &&
            !allPatternRegexes.some((regex) => regex.test(testPath))
          ) {
            errors.push(`${label} test entry is not matched by any rule pattern: ${testPath}`);
          }
          if (INTEGRATION_TEST_PATH_REGEX.test(testPath) && !hasIntegrationGate) {
            errors.push(
              `${label} lists integration test ${testPath} without an integration gate (qa:integration, test, or qa:full)`,
            );
          }
        }
      }
    }

    if (rule.e2eSpecs !== undefined) {
      if (!Array.isArray(rule.e2eSpecs)) {
        errors.push(`${label} e2eSpecs must be an array`);
      } else {
        const seenSpecs = new Set();
        for (const specPath of rule.e2eSpecs) {
          if (typeof specPath !== 'string' || specPath.length === 0) {
            errors.push(`${label} e2eSpec entry must be a non-empty string`);
            continue;
          }
          if (seenSpecs.has(specPath)) {
            errors.push(`${label} contains duplicate e2eSpec entry: ${specPath}`);
            continue;
          }
          seenSpecs.add(specPath);
          if (/[*?[{]/.test(specPath)) {
            errors.push(`${label} e2eSpec entry must not contain glob wildcards: ${specPath}`);
            continue;
          }
          if (!E2E_SPEC_PATH_REGEX.test(specPath)) {
            errors.push(
              `${label} e2eSpec entry must be a .spec.ts file under e2e/ or simulation/runner/specs/: ${specPath}`,
            );
            continue;
          }
          let isTracked = true;
          if (trackedFileSet) {
            if (!trackedFileSet.has(specPath)) {
              errors.push(`${label} e2eSpec entry is not a tracked file: ${specPath}`);
              isTracked = false;
            }
          }
          if (isTracked && options.root && options.trackedFiles === undefined) {
            const resolvedSpecPath = resolve(options.root, specPath);
            if (!existsSync(resolvedSpecPath) || !statSync(resolvedSpecPath).isFile()) {
              errors.push(`${label} e2eSpec entry references missing file: ${specPath}`);
              isTracked = false;
            }
          }
          if (
            isTracked &&
            allPatternRegexes.length > 0 &&
            !allPatternRegexes.some((regex) => regex.test(specPath))
          ) {
            errors.push(`${label} e2eSpec entry is not matched by any rule pattern: ${specPath}`);
          }
        }
        const hasBuildBackedE2eGate =
          rule.broadRegression === true ||
          ruleGates.some((gate) => BUILD_BACKED_E2E_GATES.has(gate));
        if (rule.e2eSpecs.length > 0 && !hasBuildBackedE2eGate) {
          errors.push(`${label} declares e2eSpecs without a build-backed E2E gate`);
        }
      }
    }

    if (rule.journeys !== undefined) {
      if (!Array.isArray(rule.journeys)) {
        errors.push(`${label} journeys must be an array`);
      } else {
        const seenJourneys = new Set();
        for (const journey of rule.journeys) {
          if (typeof journey !== 'string' || journey.length === 0) {
            errors.push(`${label} journey entry must be a non-empty string`);
            continue;
          }
          if (seenJourneys.has(journey)) {
            errors.push(`${label} contains duplicate journey entry: ${journey}`);
            continue;
          }
          seenJourneys.add(journey);
          if (KNOWN_PLAYWRIGHT_JOURNEY_TAGS.has(journey)) {
            continue;
          }
          if (JOURNEY_SPEC_PATH_REGEX.test(journey)) {
            if (trackedFileSet && !trackedFileSet.has(journey)) {
              errors.push(`${label} journey spec is not a tracked file: ${journey}`);
            }
            continue;
          }
          errors.push(
            `${label} journey entry must be a real Playwright @tag or tracked e2e/journeys/*.spec.ts path: ${journey}`,
          );
        }
      }
    }
  }

  if (trackedFiles && trackedFiles.length > 0 && options.checkCoverage !== false) {
    const unmapped = trackedFiles.filter(
      (file) => !allPatternRegexes.some((regex) => regex.test(file)),
    );
    if (unmapped.length > 0) {
      const preview = unmapped.slice(0, 20).join(', ');
      const suffix = unmapped.length > 20 ? ` (+${unmapped.length - 20} more)` : '';
      errors.push(`Unmapped tracked files (${unmapped.length}): ${preview}${suffix}`);
    }
  }

  return errors;
}

export function globToRegExp(glob) {
  let pattern = '';
  for (let i = 0; i < glob.length; i += 1) {
    if (glob.slice(i, i + 3) === '**/') {
      pattern += '(?:.*/)?';
      i += 2;
      continue;
    }
    const char = glob[i];
    if (char === '*' && glob[i + 1] === '*') {
      pattern += '.*';
      i += 1;
    } else if (char === '*') {
      pattern += '[^/]*';
    } else if (char === '?') {
      pattern += '[^/]';
    } else {
      pattern += char.replace(/[|\\{}()[\]^$+?.]/g, '\\$&');
    }
  }
  return new RegExp(`^${pattern}$`);
}

function runGit(args, root) {
  try {
    return execFileSync('git', ['-c', 'core.quotepath=false', ...args], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: GIT_MAX_BUFFER,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    const stderr =
      error && typeof error === 'object' && 'stderr' in error && error.stderr
        ? String(error.stderr).trim()
        : '';
    const detail = stderr || (error instanceof Error ? error.message : String(error));
    throw new Error(`git ${args.join(' ')} failed: ${detail}`);
  }
}

/**
 * @param {{ root?: string, base?: string | null }} [options]
 */
export function collectGitFiles({ root = process.cwd(), base = null } = {}) {
  if (base !== null && base !== undefined) {
    if (typeof base !== 'string' || base.trim().length === 0) {
      throw new Error('Git base ref must be a non-empty string');
    }
    runGit(['rev-parse', '--verify', `${base.trim()}^{commit}`], root);
  }
  const commands = [
    ...(base ? [['diff', '--name-only', '-z', `${base.trim()}...HEAD`]] : []),
    ['diff', '--name-only', '-z'],
    ['diff', '--cached', '--name-only', '-z'],
    ['ls-files', '--others', '--exclude-standard', '-z'],
  ];
  const files = new Set();
  for (const command of commands) {
    const output = runGit(command, root);
    for (const entry of output.split('\0')) {
      const normalized = normalizeRepoPath(entry);
      if (normalized) files.add(normalized);
    }
  }
  return [...files].sort();
}

export function loadImpactMap(root = process.cwd()) {
  return JSON.parse(readFileSync(resolve(root, 'qa', 'impact-map.json'), 'utf8'));
}

export function buildE2eCommands(e2eSpecs) {
  const chromiumSpecs = [];
  const journeySpecs = [];
  const pwaUpdateSpecs = [];
  const pwaShellUpgradeSpecs = [];
  const visualSpecs = [];
  const simulationSpecs = [];

  for (const spec of e2eSpecs) {
    if (spec.startsWith('simulation/runner/specs/')) {
      simulationSpecs.push(spec);
    } else if (spec.startsWith('e2e/journeys/')) {
      journeySpecs.push(spec);
    } else if (spec === 'e2e/pwa-update.spec.ts') {
      pwaUpdateSpecs.push(spec);
    } else if (spec === 'e2e/pwa-shell-upgrade.spec.ts') {
      pwaShellUpgradeSpecs.push(spec);
    } else if (spec === 'e2e/visual-regression.spec.ts') {
      visualSpecs.push(spec);
    } else if (spec.startsWith('e2e/')) {
      chromiumSpecs.push(spec);
    }
  }

  const commands = [];
  const distSubCommands = [];
  if (chromiumSpecs.length > 0) {
    distSubCommands.push(`npx playwright test --project=chromium ${chromiumSpecs.join(' ')}`);
  }
  if (journeySpecs.length > 0) {
    distSubCommands.push(`npx playwright test --project=journeys ${journeySpecs.join(' ')}`);
  }
  if (pwaUpdateSpecs.length > 0) {
    distSubCommands.push(`npx playwright test --project=pwa ${pwaUpdateSpecs.join(' ')}`);
  }
  if (visualSpecs.length > 0) {
    distSubCommands.push(`npx playwright test --project=visual ${visualSpecs.join(' ')}`);
  }
  if (pwaShellUpgradeSpecs.length > 0) {
    distSubCommands.push('npm run e2e:shell-upgrade');
  }
  if (distSubCommands.length > 0) {
    commands.push(`npm run build:e2e && ${distSubCommands.join(' && ')}`);
  }
  if (simulationSpecs.length > 0) {
    commands.push(
      `npm run build:e2e:sim && npx cross-env E2E_DIST_DIR=dist-sim playwright test --project=simulation ${simulationSpecs.join(' ')}`,
    );
  }
  return commands;
}

/**
 * @param {{ files: string[], impactMap: any, root?: string | null }} options
 */
export function buildImpactPlan({ files, impactMap, root = null }) {
  const normalizedFiles = [
    ...new Set((files ?? []).map((file) => normalizeRepoPath(file, root)).filter(Boolean)),
  ];
  const matchedRules = impactMap.rules.filter((rule) =>
    normalizedFiles.some((file) =>
      rule.patterns.some((pattern) => globToRegExp(pattern).test(file)),
    ),
  );
  const matchedFiles = new Set(
    normalizedFiles.filter((file) =>
      matchedRules.some((rule) =>
        rule.patterns.some((pattern) => globToRegExp(pattern).test(file)),
      ),
    ),
  );
  const hasUnmatchedFiles = normalizedFiles.some((file) => !matchedFiles.has(file));
  const usesDefaultGates = normalizedFiles.length === 0 || hasUnmatchedFiles;
  const gates = new Set(usesDefaultGates ? impactMap.default.gates : []);
  const tests = new Set();
  const e2eSpecs = new Set();
  const journeys = new Set();
  let broadRegression = usesDefaultGates && impactMap.default.gates.includes('qa:full');
  for (const rule of matchedRules) {
    rule.gates.forEach((gate) => gates.add(gate));
    (rule.tests ?? []).forEach((test) => tests.add(test));
    (rule.e2eSpecs ?? []).forEach((spec) => e2eSpecs.add(spec));
    (rule.journeys ?? []).forEach((journey) => journeys.add(journey));
    broadRegression ||= rule.broadRegression === true;
  }
  if (broadRegression) gates.add('qa:full');

  const orderedE2eSpecs = [...e2eSpecs];
  return {
    schemaVersion: 1,
    files: normalizedFiles,
    matchedRules: matchedRules.map((rule) => rule.id),
    gates: normalizeGates(gates),
    tests: [...tests],
    e2eSpecs: orderedE2eSpecs,
    e2eCommands: buildE2eCommands(orderedE2eSpecs),
    journeys: [...journeys],
    broadRegression,
  };
}

export function formatImpactPlan(plan) {
  const lines = [
    'QA impact plan',
    `Changed files: ${plan.files.length > 0 ? plan.files.join(', ') : '(none detected)'}`,
    `Matched rules: ${plan.matchedRules.length > 0 ? plan.matchedRules.join(', ') : '(default)'}`,
    `Required gates (executable): ${plan.gates.join(' → ')}`,
  ];
  if (plan.gates.includes('qa:journeys')) {
    lines.push(
      '  Note: qa:journeys builds dist/ and runs @p0 journeys only; run targeted E2E commands below for feature specs.',
    );
  }
  if (plan.tests.length > 0) {
    lines.push(`Focused tests (executable): ${plan.tests.join(', ')}`);
  }
  if (Array.isArray(plan.e2eSpecs) && plan.e2eSpecs.length > 0) {
    lines.push(`Targeted E2E specs (executable): ${plan.e2eSpecs.join(', ')}`);
  }
  if (Array.isArray(plan.e2eCommands) && plan.e2eCommands.length > 0) {
    lines.push('Targeted E2E commands (executable):');
    for (const command of plan.e2eCommands) {
      lines.push(`  ${command}`);
    }
  }
  if (plan.journeys.length > 0) {
    lines.push(`Journey tags/specs (advisory): ${plan.journeys.join(', ')}`);
  }
  lines.push(
    `Broad regression: ${plan.broadRegression ? 'required' : 'not required by matched rules'}`,
  );
  return lines.join('\n');
}

export function parseQaImpactArgs(args = []) {
  let validate = false;
  let json = false;
  let base = null;
  let hasExplicitFiles = false;
  const files = [];

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--validate') {
      validate = true;
    } else if (arg === '--json') {
      json = true;
    } else if (arg === '--base') {
      const next = args[i + 1];
      if (!next || next.startsWith('--')) {
        return { error: '--base requires a git ref value' };
      }
      base = next;
      i += 1;
    } else if (arg.startsWith('--base=')) {
      const value = arg.slice('--base='.length);
      if (!value) {
        return { error: '--base requires a git ref value' };
      }
      base = value;
    } else if (arg === '--files') {
      hasExplicitFiles = true;
      let consumed = 0;
      while (i + 1 < args.length && !args[i + 1].startsWith('--')) {
        files.push(args[i + 1]);
        i += 1;
        consumed += 1;
      }
      if (consumed === 0) {
        return { error: '--files requires at least one file path' };
      }
    } else {
      return { error: `Unknown or unexpected argument: ${arg}` };
    }
  }

  return { validate, json, base, hasExplicitFiles, files, error: null };
}

export function runQaImpactCli(args = process.argv.slice(2), root = process.cwd()) {
  const parsed = parseQaImpactArgs(args);
  if (parsed.error) {
    console.error(`QA impact CLI error: ${parsed.error}`);
    return 1;
  }

  let impactMap;
  try {
    impactMap = loadImpactMap(root);
  } catch (error) {
    console.error(`QA impact map error: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }

  const errors = validateImpactMap(impactMap, { root });
  if (errors.length > 0) {
    errors.forEach((message) => console.error(`QA impact map error: ${message}`));
    return 1;
  }

  if (parsed.validate) {
    if (parsed.json) {
      console.log(JSON.stringify({ valid: true, rules: impactMap.rules.length }, null, 2));
    } else {
      console.log(`QA impact map valid: ${impactMap.rules.length} rules`);
    }
    return 0;
  }

  let files;
  try {
    files = parsed.hasExplicitFiles ? parsed.files : collectGitFiles({ root, base: parsed.base });
  } catch (error) {
    console.error(`QA impact git error: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }

  const plan = buildImpactPlan({ files, impactMap, root });
  if (parsed.json) console.log(JSON.stringify(plan, null, 2));
  else console.log(formatImpactPlan(plan));
  return 0;
}

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const isMain =
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href ===
    pathToFileURL(resolve(scriptDirectory, 'qa-impact.mjs')).href;
if (isMain) process.exitCode = runQaImpactCli();
