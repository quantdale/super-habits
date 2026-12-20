import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve } from 'node:path';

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
    const output = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
      cwd: root,
      encoding: 'utf8',
    });
    return [
      ...new Set(
        output
          .split(/\r?\n/)
          .map((file) => file.trim().replaceAll('\\', '/'))
          .filter((file) => Boolean(file) && existsSync(resolve(root, file))),
      ),
    ];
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
  'qa:integration',
  'qa:timezones',
  'build:e2e',
  'qa:journeys',
  'e2e:journeys:p0',
  'e2e:journeys',
  'qa:sync',
  'e2e:sync',
  'qa:simulation',
  'qa:full',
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
  if (gates.includes('e2e:journeys:p0')) {
    errors.push(`${label} must use qa:journeys instead of build-less e2e:journeys:p0`);
  }
  if (gates.includes('e2e:sync')) {
    errors.push(`${label} must use qa:sync instead of build-less e2e:sync`);
  }
  if (gates.includes('e2e:journeys') && !gates.includes('build:e2e')) {
    errors.push(`${label} references e2e:journeys without build:e2e prerequisite`);
  }
}

export function validateImpactMap(impactMap, options = {}) {
  const errors = [];
  if (impactMap.schemaVersion !== 1) errors.push('schemaVersion must be 1');
  if (!impactMap.default || !Array.isArray(impactMap.default.gates)) {
    errors.push('default.gates must be an array');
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
          : new Set(Object.keys(rawScripts));

  const trackedFiles =
    options.trackedFiles !== undefined
      ? options.trackedFiles
      : options.root
        ? collectTrackedFiles(options.root)
        : null;

  if (Array.isArray(impactMap.default?.gates)) {
    validateGatePrerequisites(impactMap.default.gates, 'default.gates', errors);
    if (knownScripts) {
      for (const gate of impactMap.default.gates) {
        if (!knownScripts.has(gate)) {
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
    if (ids.has(rule.id)) errors.push(`duplicate rule id: ${rule.id}`);
    ids.add(rule.id);
    if (!Array.isArray(rule.patterns) || rule.patterns.length === 0) {
      errors.push(`rules[${index}].patterns must be a non-empty array`);
    } else if (Array.isArray(trackedFiles)) {
      for (const pattern of rule.patterns) {
        const regex = globToRegExp(pattern);
        if (!trackedFiles.some((file) => regex.test(file))) {
          errors.push(`rules[${index}] (${rule.id}) pattern matches no tracked files: ${pattern}`);
        }
      }
    }
    if (!Array.isArray(rule.gates) || rule.gates.length === 0) {
      errors.push(`rules[${index}].gates must be a non-empty array`);
    } else {
      validateGatePrerequisites(rule.gates, `rules[${index}] (${rule.id})`, errors);
      if (knownScripts) {
        for (const gate of rule.gates) {
          if (!knownScripts.has(gate)) {
            errors.push(
              `rules[${index}] (${rule.id}) references unknown package.json script: ${gate}`,
            );
          }
        }
      }
    }
    if (rule.tests !== undefined) {
      if (!Array.isArray(rule.tests)) {
        errors.push(`rules[${index}] (${rule.id}) tests must be an array`);
      } else {
        for (const testPath of rule.tests) {
          if (typeof testPath !== 'string' || testPath.length === 0) {
            errors.push(`rules[${index}] (${rule.id}) test entry must be a non-empty string`);
            continue;
          }
          if (/[*?[{]/.test(testPath)) {
            errors.push(
              `rules[${index}] (${rule.id}) test entry must not contain glob wildcards: ${testPath}`,
            );
            continue;
          }
          let existsOnDisk = true;
          if (options?.root) {
            const resolvedTestPath = resolve(options.root, testPath);
            if (!existsSync(resolvedTestPath) || !statSync(resolvedTestPath).isFile()) {
              errors.push(
                `rules[${index}] (${rule.id}) test entry references missing file: ${testPath}`,
              );
              existsOnDisk = false;
            }
          }
          if (
            existsOnDisk &&
            allPatternRegexes.length > 0 &&
            !allPatternRegexes.some((regex) => regex.test(testPath))
          ) {
            errors.push(
              `rules[${index}] (${rule.id}) test entry is not matched by any rule pattern: ${testPath}`,
            );
          }
        }
      }
    }
  }
  return errors;
}

export function globToRegExp(glob) {
  let pattern = '';
  for (let i = 0; i < glob.length; i += 1) {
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

export function collectGitFiles({ root = process.cwd(), base = null } = {}) {
  const commands = [
    ['diff', '--name-only', ...(base ? [base] : [])],
    ['diff', '--cached', '--name-only'],
    ['ls-files', '--others', '--exclude-standard'],
  ];
  const files = new Set();
  for (const command of commands) {
    try {
      const output = execFileSync('git', command, { cwd: root, encoding: 'utf8' });
      output
        .split(/\r?\n/)
        .map((file) => file.trim().replaceAll('\\', '/'))
        .filter(Boolean)
        .forEach((file) => files.add(file));
    } catch {
      // A caller can still use explicit files outside a Git checkout.
    }
  }
  return [...files].sort();
}

export function loadImpactMap(root = process.cwd()) {
  return JSON.parse(readFileSync(resolve(root, 'qa', 'impact-map.json'), 'utf8'));
}

export function buildImpactPlan({ files, impactMap }) {
  const matchedRules = impactMap.rules.filter((rule) =>
    files.some((file) => rule.patterns.some((pattern) => globToRegExp(pattern).test(file))),
  );
  const matchedFiles = new Set(
    files.filter((file) =>
      matchedRules.some((rule) =>
        rule.patterns.some((pattern) => globToRegExp(pattern).test(file)),
      ),
    ),
  );
  const hasUnmatchedFiles = files.some((file) => !matchedFiles.has(file));
  const usesDefaultGates = files.length === 0 || hasUnmatchedFiles;
  const gates = new Set(usesDefaultGates ? impactMap.default.gates : []);
  const tests = new Set();
  const journeys = new Set();
  let broadRegression = usesDefaultGates && impactMap.default.gates.includes('qa:full');
  for (const rule of matchedRules) {
    rule.gates.forEach((gate) => gates.add(gate));
    (rule.tests ?? []).forEach((test) => tests.add(test));
    (rule.journeys ?? []).forEach((journey) => journeys.add(journey));
    broadRegression ||= rule.broadRegression === true;
  }
  if (broadRegression) gates.add('qa:full');

  return {
    schemaVersion: 1,
    files,
    matchedRules: matchedRules.map((rule) => rule.id),
    gates: normalizeGates(gates),
    tests: [...tests],
    journeys: [...journeys],
    broadRegression,
  };
}

export function formatImpactPlan(plan) {
  const lines = [
    'QA impact plan',
    `Changed files: ${plan.files.length > 0 ? plan.files.join(', ') : '(none detected)'}`,
    `Matched rules: ${plan.matchedRules.length > 0 ? plan.matchedRules.join(', ') : '(default)'}`,
    `Required gates: ${plan.gates.join(' → ')}`,
  ];
  if (plan.tests.length > 0) lines.push(`Focused tests: ${plan.tests.join(', ')}`);
  if (plan.journeys.length > 0) lines.push(`Journeys/scenarios: ${plan.journeys.join(', ')}`);
  lines.push(
    `Broad regression: ${plan.broadRegression ? 'required' : 'not required by matched rules'}`,
  );
  return lines.join('\n');
}

export function runQaImpactCli(args = process.argv.slice(2), root = process.cwd()) {
  const impactMap = loadImpactMap(root);
  const errors = validateImpactMap(impactMap, { root });
  if (errors.length > 0) {
    errors.forEach((message) => console.error(`QA impact map error: ${message}`));
    return 1;
  }
  if (args.includes('--validate')) {
    console.log(`QA impact map valid: ${impactMap.rules.length} rules`);
    return 0;
  }
  const baseIndex = args.indexOf('--base');
  const base = baseIndex >= 0 ? args[baseIndex + 1] : null;
  const explicitIndex = args.indexOf('--files');
  const files =
    explicitIndex >= 0
      ? args.slice(explicitIndex + 1).filter((file) => file && !file.startsWith('--'))
      : collectGitFiles({ root, base });
  const normalizedFiles = files.map((file) => file.trim().replaceAll('\\', '/')).filter(Boolean);
  const plan = buildImpactPlan({ files: normalizedFiles, impactMap });
  if (args.includes('--json')) console.log(JSON.stringify(plan, null, 2));
  else console.log(formatImpactPlan(plan));
  return 0;
}

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const isMain =
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href ===
    pathToFileURL(resolve(scriptDirectory, 'qa-impact.mjs')).href;
if (isMain) process.exitCode = runQaImpactCli();
