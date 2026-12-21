/**
 * Journey-label parity guard (WM2.4, reconciled for the V2 Living Sanctuary
 * shell whose authoritative rail lives in `reboot/shell/navItems.ts`).
 *
 * Root cause it guards against: E2E helpers and journeys clicking stale rail
 * labels after a shell rename without any fast static check catching the drift.
 *
 * Single source of truth: `STUDIO_NAV_ITEMS` in `reboot/shell/navItems.ts`
 * (with backwards-compatible parsing of legacy `NAV_ITEMS` blocks).
 * Checked consumers: every e2e helper/journey tab-label map plus inline
 * `getByRole('button', { name: '<label>', exact: true })` tab clicks.
 *
 * Exit 1 with a named diff on any mismatch. Wired into `qa:fast`.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.cwd();

/**
 * Parse rail labels from either the mounted V2 `STUDIO_NAV_ITEMS` block
 * (`reboot/shell/navItems.ts`) or a legacy `NAV_ITEMS` block (`app/index.tsx`).
 * Exported for unit tests — importing this module never triggers CLI side effects.
 */
export function parseRailLabels(source) {
  const studioBlock = source.match(/export const STUDIO_NAV_ITEMS: NavItem\[\] = \[([\s\S]*?)\];/);
  if (studioBlock) {
    const railLabels = new Map();
    for (const entry of studioBlock[1].matchAll(/id:\s*'([^']+)'[\s\S]*?label:\s*'([^']+)'/g)) {
      railLabels.set(entry[1], entry[2]);
    }
    return railLabels.size > 0 ? railLabels : null;
  }

  const navBlock = source.match(/const NAV_ITEMS: NavItem\[\] = \[([\s\S]*?)\];/);
  if (!navBlock) return null;
  const railLabels = new Map();
  for (const entry of navBlock[1].matchAll(/\{ name: '([^']+)', label: '([^']+)'/g)) {
    railLabels.set(entry[1], entry[2]);
  }
  return railLabels.size > 0 ? railLabels : null;
}

function collectFiles(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) collectFiles(full, files);
    else if (/\.(ts|tsx)$/.test(entry)) files.push(full);
  }
  return files;
}

export function runParityCheck(baseDir = root) {
  const failures = [];

  // --- Source of truth: mounted rail in reboot/shell/navItems.ts ----------
  const studioNavPath = join(baseDir, 'reboot', 'shell', 'navItems.ts');
  const legacyIndexPath = join(baseDir, 'app', 'index.tsx');
  const sourcePath = existsSync(studioNavPath) ? studioNavPath : legacyIndexPath;
  const railSource = readFileSync(sourcePath, 'utf8');
  const railLabels = parseRailLabels(railSource);
  if (!railLabels) {
    return {
      ok: false,
      railLabels: null,
      failures: [
        `journey-label-parity: cannot parse STUDIO_NAV_ITEMS or NAV_ITEMS entries in ${sourcePath}`,
      ],
    };
  }

  // --- Consumers 1: explicit label maps in e2e ----------------------------
  const e2eDir = join(baseDir, 'e2e');
  const labelMapPatterns = [
    // TAB_LABELS = { overview: 'Today', ... }
    { name: 'TAB_LABELS', regex: /const TAB_LABELS(?::[^=]*)?= \{([\s\S]*?)\} as const/ },
    // TAB_LABELS_NAMES: Record<SectionName, string> = { overview: 'Today', ... }
    { name: 'TAB_LABELS_NAMES', regex: /const TAB_LABELS_NAMES(?::[^=]*)?= \{([\s\S]*?)\};/ },
  ];
  const sectionNameToRailKey = { overview: 'overview', pomodoro: 'pomodoro' };

  for (const file of collectFiles(e2eDir)) {
    const source = readFileSync(file, 'utf8');
    for (const map of labelMapPatterns) {
      const block = source.match(map.regex);
      if (!block) continue;
      for (const entry of block[1].matchAll(/(\w+):\s*'([^']+)'/g)) {
        const key = entry[1];
        const label = entry[2];
        const railKey = sectionNameToRailKey[key] ?? key;
        const expected = railLabels.get(railKey);
        if (!railLabels.has(railKey)) continue;
        if (expected !== label) {
          failures.push(`${file}: map "${map.name}" ${key}: '${label}' != app rail '${expected}'`);
        }
      }
    }
  }

  // --- Consumers 2: inline tab clicks by exact rail label -----------------
  const knownSectionWords = [
    'Overview',
    'To Do',
    'Tasks',
    'Habits',
    'Focus',
    'Workout',
    'Calories',
    'Nutrition',
    'Today',
    'Passport',
  ];
  const staleSectionWords = new Set(['Overview', 'To Do', 'Calories']);
  for (const file of collectFiles(e2eDir)) {
    if (file.endsWith('journey-label-parity.test.ts')) continue;
    const source = readFileSync(file, 'utf8');
    for (const entry of source.matchAll(
      /getByRole\('button',\s*\{\s*name:\s*'([^']+)',\s*exact:\s*true\s*\}\)/g,
    )) {
      const name = entry[1];
      if (staleSectionWords.has(name) && ![...railLabels.values()].includes(name)) {
        failures.push(
          `${file}: inline tab click on stale label '${name}' (rail has no such label)`,
        );
      } else if (knownSectionWords.includes(name) && ![...railLabels.values()].includes(name)) {
        failures.push(`${file}: inline tab click '${name}' is not a current rail label`);
      }
    }
  }

  // --- Consumers 3: inline getByRole('tab', { name: ... }) in journeys ----
  const journeysDir = join(e2eDir, 'journeys');
  if (existsSync(journeysDir)) {
    for (const file of collectFiles(journeysDir)) {
      if (!file.endsWith('.spec.ts')) continue;
      const source = readFileSync(file, 'utf8');
      for (const entry of source.matchAll(
        /getByRole\(\s*['"]tab['"]\s*,\s*\{\s*name:\s*['"]([^'"]+)['"][^}]*\}\s*\)/g,
      )) {
        const name = entry[1];
        if (staleSectionWords.has(name) && ![...railLabels.values()].includes(name)) {
          failures.push(
            `${file}: inline tab role assertion on stale label '${name}' (rail has no such label)`,
          );
        } else if (knownSectionWords.includes(name) && ![...railLabels.values()].includes(name)) {
          failures.push(`${file}: inline tab role assertion '${name}' is not a current rail label`);
        }
      }
    }
  }

  return { ok: failures.length === 0, railLabels, failures };
}

const isDirectRun =
  typeof process.argv[1] === 'string' &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const result = runParityCheck(root);
  if (!result.ok) {
    console.error(`journey-label-parity: ${result.failures.length} mismatch(es):`);
    for (const failure of result.failures) console.error(`  - ${failure}`);
    process.exit(1);
  }
  console.log(
    `journey-label-parity: OK — rail [${[...result.railLabels.entries()]
      .map(([key, label]) => `${key}=${label}`)
      .join(', ')}]; all e2e label maps and inline tab clicks agree`,
  );
}
