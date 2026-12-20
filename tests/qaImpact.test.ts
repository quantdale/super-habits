import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildImpactPlan,
  collectTrackedFiles,
  formatImpactPlan,
  globToRegExp,
  loadImpactMap,
  normalizeGates,
  validateImpactMap,
} from '../scripts/qa-impact.mjs';

const repositoryRoot = resolve(__dirname, '..');

describe('qa-impact map and planner', () => {
  const impactMap = loadImpactMap(repositoryRoot);

  it('validates qa/impact-map.json against package.json scripts and tracked files', () => {
    expect(validateImpactMap(impactMap, { root: repositoryRoot })).toEqual([]);
  });

  it('uses only concrete existing test paths (no unrunnable glob strings) in rule.tests', () => {
    for (const rule of impactMap.rules) {
      for (const testPath of rule.tests ?? []) {
        expect(testPath, `${rule.id} test entry must not contain globs`).not.toContain('*');
        expect(
          existsSync(resolve(repositoryRoot, testPath)),
          `${rule.id} references missing test file ${testPath}`,
        ).toBe(true);
      }
    }
  });

  it('leaves zero unmapped tracked files under runtime, backend, scripts, and tests directories', () => {
    const trackedFiles = collectTrackedFiles(repositoryRoot) ?? [];
    expect(trackedFiles.length).toBeGreaterThan(0);

    const allPatterns = impactMap.rules.flatMap((rule: { patterns: string[] }) =>
      rule.patterns.map((pattern: string) => globToRegExp(pattern)),
    );
    const runtimePrefixes = [
      'app/',
      'core/',
      'features/',
      'lib/',
      'reboot/',
      'supabase/',
      'scripts/',
      'tests/',
    ];
    const unmapped = trackedFiles.filter(
      (file: string) =>
        runtimePrefixes.some((prefix) => file.startsWith(prefix)) &&
        !allPatterns.some((regex: RegExp) => regex.test(file)),
    );
    expect(unmapped).toEqual([]);
  });

  it('routes reboot/screens/HabitGardenScreen.tsx to habits + build-backed web E2E + concrete habit tests', () => {
    const plan = buildImpactPlan({
      files: ['reboot/screens/HabitGardenScreen.tsx'],
      impactMap,
    });

    expect(plan.matchedRules).toContain('habits');
    expect(plan.matchedRules).toContain('native-ui-and-persistence');
    expect(plan.gates).toEqual([
      'qa:fast',
      'qa:integration',
      'qa:journeys',
      'qa:native:smoke',
      'qa:native:targeted',
    ]);
    expect(plan.tests).toEqual(
      expect.arrayContaining([
        'tests/habits.domain.test.ts',
        'tests/habits.data.test.ts',
        'tests/habitStreak.domain.test.ts',
        'tests/integration/habitConcurrency.test.ts',
        'tests/integration/habitScheduling.test.ts',
        'tests/integration/constraints.test.ts',
      ]),
    );
  });

  it('routes core/backup/backupRestore.ts to backup-and-portable with canonical deduplicated broad regression', () => {
    const plan = buildImpactPlan({
      files: ['core/backup/backupRestore.ts'],
      impactMap,
    });

    expect(plan.matchedRules).toContain('backup-and-portable');
    expect(plan.broadRegression).toBe(true);
    expect(plan.gates).toEqual(['qa:fast', 'qa:sync', 'qa:full']);
    expect(plan.tests).toEqual(
      expect.arrayContaining([
        'tests/backupInventoryCoherence.test.ts',
        'tests/integration/backupRestore.test.ts',
      ]),
    );
  });

  it('routes features/habits/habits.domain.ts cleanly without broad regression', () => {
    const plan = buildImpactPlan({
      files: ['features/habits/habits.domain.ts'],
      impactMap,
    });

    expect(plan.matchedRules).toEqual(['habits']);
    expect(plan.broadRegression).toBe(false);
    expect(plan.gates).toEqual(['qa:fast', 'qa:integration', 'qa:journeys']);
    expect(plan.tests).toContain('tests/habits.domain.test.ts');
  });

  it('does not false-positive tests/useGuardedAsyncRefresh.test.ts into sync-and-restore', () => {
    const plan = buildImpactPlan({
      files: ['tests/useGuardedAsyncRefresh.test.ts'],
      impactMap,
    });

    expect(plan.matchedRules).toEqual(['reboot-web-shell']);
    expect(plan.matchedRules).not.toContain('sync-and-restore');
    expect(plan.broadRegression).toBe(false);
    expect(plan.gates).toEqual(['qa:fast', 'qa:integration', 'qa:journeys']);
  });

  it('routes passive docs (CLAUDE.md, e2e/README.md) to qa:fast only while keeping CI workflows broad', () => {
    for (const docFile of ['CLAUDE.md', 'e2e/README.md']) {
      const docPlan = buildImpactPlan({ files: [docFile], impactMap });
      expect(docPlan.matchedRules, docFile).toEqual(['agent-workflow-and-documentation']);
      expect(docPlan.gates, docFile).toEqual(['qa:fast']);
      expect(docPlan.broadRegression, docFile).toBe(false);
    }

    const ciPlan = buildImpactPlan({ files: ['.github/workflows/ci.yml'], impactMap });
    expect(ciPlan.matchedRules).toEqual(['pwa-and-build-pipeline']);
    expect(ciPlan.broadRegression).toBe(true);
    expect(ciPlan.gates).toEqual(['qa:fast', 'qa:full']);
  });

  it('routes newly covered critical areas (reboot shell, theme, gamification, assistant, pwa, supabase)', () => {
    const rebootShell = buildImpactPlan({
      files: ['reboot/shell/RebootAppShell.tsx'],
      impactMap,
    });
    expect(rebootShell.matchedRules).toContain('reboot-web-shell');
    expect(rebootShell.gates).toContain('qa:journeys');

    const theme = buildImpactPlan({ files: ['core/theme/registry.ts'], impactMap });
    expect(theme.matchedRules).toContain('theming-and-contrast');
    expect(theme.gates).toEqual(['qa:fast', 'validate:themes', 'qa:journeys']);

    const gamification = buildImpactPlan({
      files: ['features/gamification/gamification.domain.ts'],
      impactMap,
    });
    expect(gamification.matchedRules).toContain('gamification');
    expect(gamification.gates).toEqual(['qa:fast', 'qa:integration', 'qa:journeys']);

    const assistant = buildImpactPlan({
      files: ['features/assistant/assistantRuntime.ts'],
      impactMap,
    });
    expect(assistant.matchedRules).toContain('ai-assistant');

    const sw = buildImpactPlan({ files: ['public/sw.js'], impactMap });
    expect(sw.matchedRules).toContain('pwa-and-build-pipeline');
    expect(sw.broadRegression).toBe(true);
    expect(sw.gates).toEqual(['qa:fast', 'qa:full']);

    const supabase = buildImpactPlan({
      files: ['supabase/migrations/20261208000001_m2_habits_unit_pomodoro_habit_link.sql'],
      impactMap,
    });
    expect(supabase.matchedRules).toContain('supabase-schema-and-functions');
    expect(supabase.gates).toEqual(['qa:fast', 'supabase:schema:validate', 'qa:sync', 'qa:full']);
    expect(supabase.broadRegression).toBe(true);
  });

  it('orders gates canonically and deduplicates subsumed gates without losing coverage', () => {
    // Mixed mapped + unmapped diff: fast/static gates always precede qa:full.
    const mixed = buildImpactPlan({
      files: ['core/theme/registry.ts', 'lib/time.ts', 'unmapped/experimental.ts'],
      impactMap,
    });
    expect(mixed.broadRegression).toBe(true);
    expect(mixed.gates).toEqual(['qa:fast', 'validate:themes', 'qa:timezones', 'qa:full']);
    expect(mixed.gates.indexOf('validate:themes')).toBeLessThan(mixed.gates.indexOf('qa:full'));
    expect(mixed.gates.indexOf('qa:timezones')).toBeLessThan(mixed.gates.indexOf('qa:full'));

    // qa:journeys omits redundant e2e:journeys:p0.
    expect(normalizeGates(['e2e:journeys:p0', 'qa:journeys', 'qa:fast'])).toEqual([
      'qa:fast',
      'qa:journeys',
    ]);

    // build:e2e + e2e:journeys omits redundant qa:journeys and e2e:journeys:p0.
    expect(
      normalizeGates(['e2e:journeys', 'qa:journeys', 'build:e2e', 'qa:integration', 'qa:fast']),
    ).toEqual(['qa:fast', 'qa:integration', 'build:e2e', 'e2e:journeys']);

    // qa:full omits subsumed gates while preserving non-subsumed guards, timezones, sync, native, and custom gates stably.
    expect(
      normalizeGates([
        'custom:second',
        'qa:native:lifecycle',
        'qa:simulation',
        'qa:full',
        'qa:sync',
        'brand:inventory',
        'qa:integration',
        'build:e2e',
        'e2e:journeys',
        'qa:journeys',
        'qa:timezones',
        'validate:themes',
        'supabase:schema:validate',
        'qa:native:smoke',
        'custom:first',
        'qa:fast',
      ]),
    ).toEqual([
      'qa:fast',
      'validate:themes',
      'brand:inventory',
      'supabase:schema:validate',
      'qa:timezones',
      'qa:sync',
      'qa:full',
      'qa:native:smoke',
      'qa:native:lifecycle',
      'custom:second',
      'custom:first',
    ]);
  });

  it('marks broadRegression true consistently when unmatched files fall back to qa:full', () => {
    const unmatchedOnly = buildImpactPlan({
      files: ['unmapped/experimental.ts'],
      impactMap,
    });
    expect(unmatchedOnly.matchedRules).toEqual([]);
    expect(unmatchedOnly.gates).toEqual(['qa:fast', 'qa:full']);
    expect(unmatchedOnly.broadRegression).toBe(true);
    expect(formatImpactPlan(unmatchedOnly)).toContain('Broad regression: required');

    const mixed = buildImpactPlan({
      files: ['features/habits/habits.domain.ts', 'unmapped/experimental.ts'],
      impactMap,
    });
    expect(mixed.gates).toEqual(['qa:fast', 'qa:full']);
    expect(mixed.broadRegression).toBe(true);
    expect(formatImpactPlan(mixed)).toContain('Broad regression: required');
  });

  it('rejects dead patterns and unknown package.json scripts in validateImpactMap()', () => {
    const baseMap = {
      schemaVersion: 1,
      default: { gates: ['qa:fast', 'qa:full'] },
      rules: [
        {
          id: 'sample',
          patterns: ['features/habits/**'],
          gates: ['qa:fast'],
        },
      ],
    };

    const scripts = ['qa:fast', 'qa:full'];
    const trackedFiles = ['features/habits/habits.domain.ts'];
    expect(validateImpactMap(baseMap, { scripts, trackedFiles })).toEqual([]);

    // Negative control 1: dead pattern matching zero tracked files.
    const deadPatternErrors = validateImpactMap(
      {
        ...baseMap,
        rules: [
          {
            id: 'dead-rule',
            patterns: ['tests/nonExistent*.test.ts'],
            gates: ['qa:fast'],
          },
        ],
      },
      { scripts, trackedFiles },
    );
    expect(deadPatternErrors).toEqual([
      'rules[0] (dead-rule) pattern matches no tracked files: tests/nonExistent*.test.ts',
    ]);

    // Negative control 2: unknown gate in rule.gates and default.gates.
    const unknownGateErrors = validateImpactMap(
      {
        schemaVersion: 1,
        default: { gates: ['qa:fast', 'qa:does-not-exist'] },
        rules: [
          {
            id: 'bad-gate-rule',
            patterns: ['features/habits/**'],
            gates: ['qa:also-missing'],
          },
        ],
      },
      { scripts, trackedFiles },
    );
    expect(unknownGateErrors).toEqual([
      'default.gates references unknown package.json script: qa:does-not-exist',
      'rules[0] (bad-gate-rule) references unknown package.json script: qa:also-missing',
    ]);
  });

  it('rejects build-less E2E gates and unmapped/invalid rule.tests entries in validateImpactMap()', () => {
    const scripts = [
      'qa:fast',
      'qa:full',
      'build:e2e',
      'e2e:journeys',
      'e2e:journeys:p0',
      'e2e:sync',
    ];
    const trackedFiles = ['features/habits/habits.domain.ts', 'tests/habits.domain.test.ts'];

    const gateErrors = validateImpactMap(
      {
        schemaVersion: 1,
        default: { gates: ['qa:fast', 'qa:full'] },
        rules: [
          {
            id: 'bare-p0',
            patterns: ['features/habits/**'],
            gates: ['qa:fast', 'e2e:journeys:p0'],
          },
          {
            id: 'bare-sync',
            patterns: ['features/habits/**'],
            gates: ['qa:fast', 'e2e:sync'],
          },
          {
            id: 'bare-journeys',
            patterns: ['features/habits/**'],
            gates: ['qa:fast', 'e2e:journeys'],
          },
        ],
      },
      { scripts, trackedFiles },
    );
    expect(gateErrors).toEqual([
      'rules[0] (bare-p0) must use qa:journeys instead of build-less e2e:journeys:p0',
      'rules[1] (bare-sync) must use qa:sync instead of build-less e2e:sync',
      'rules[2] (bare-journeys) references e2e:journeys without build:e2e prerequisite',
    ]);

    const testErrors = validateImpactMap(
      {
        schemaVersion: 1,
        default: { gates: ['qa:fast', 'qa:full'] },
        rules: [
          {
            id: 'bad-tests-rule',
            patterns: ['features/habits/**'],
            gates: ['qa:fast'],
            tests: [
              'tests/habits.domain.test.ts',
              'tests/habits*.test.ts',
              'tests/does-not-exist.test.ts',
            ],
          },
        ],
      },
      { root: repositoryRoot, scripts, trackedFiles },
    );

    expect(testErrors).toEqual([
      'rules[0] (bad-tests-rule) test entry is not matched by any rule pattern: tests/habits.domain.test.ts',
      'rules[0] (bad-tests-rule) test entry must not contain glob wildcards: tests/habits*.test.ts',
      'rules[0] (bad-tests-rule) test entry references missing file: tests/does-not-exist.test.ts',
    ]);
  });
});
