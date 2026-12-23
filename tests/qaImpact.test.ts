import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  buildE2eCommands,
  buildImpactPlan,
  collectGitFiles,
  collectTrackedFiles,
  formatImpactPlan,
  globToRegExp,
  loadImpactMap,
  normalizeGates,
  normalizeRepoPath,
  parseQaImpactArgs,
  runQaImpactCli,
  validateImpactMap,
} from '../scripts/qa-impact.mjs';

const repositoryRoot = resolve(__dirname, '..');

function withTempDir(run: (dir: string) => void) {
  const dir = mkdtempSync(join(tmpdir(), 'superhabits-qa-impact-'));
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function initTempGitRepo(dir: string) {
  execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@superhabits.local'], {
    cwd: dir,
    stdio: 'ignore',
  });
  execFileSync('git', ['config', 'user.name', 'SuperHabits Test'], {
    cwd: dir,
    stdio: 'ignore',
  });
}

describe('qa-impact map and planner', () => {
  const impactMap = loadImpactMap(repositoryRoot);

  it('validates qa/impact-map.json against package.json scripts and all tracked files', () => {
    expect(validateImpactMap(impactMap, { root: repositoryRoot })).toEqual([]);
  });

  it('uses only concrete tracked files in rule.tests and rule.e2eSpecs', () => {
    const trackedFiles = collectTrackedFiles(repositoryRoot);
    expect(trackedFiles).not.toBeNull();
    const trackedSet = new Set(trackedFiles);

    for (const rule of impactMap.rules) {
      for (const testPath of rule.tests ?? []) {
        expect(testPath, `${rule.id} test entry must not contain globs`).not.toContain('*');
        expect(
          trackedSet.has(testPath),
          `${rule.id} references untracked test file ${testPath}`,
        ).toBe(true);
        expect(
          existsSync(resolve(repositoryRoot, testPath)),
          `${rule.id} references missing test file ${testPath}`,
        ).toBe(true);
      }
      for (const specPath of rule.e2eSpecs ?? []) {
        expect(specPath, `${rule.id} e2eSpec entry must not contain globs`).not.toContain('*');
        expect(
          trackedSet.has(specPath),
          `${rule.id} references untracked e2eSpec file ${specPath}`,
        ).toBe(true);
        expect(
          existsSync(resolve(repositoryRoot, specPath)),
          `${rule.id} references missing e2eSpec file ${specPath}`,
        ).toBe(true);
      }
    }
  });

  it('leaves zero unmapped tracked files across the entire repository', () => {
    const trackedFiles = collectTrackedFiles(repositoryRoot);
    expect(trackedFiles).not.toBeNull();
    expect(trackedFiles!.length).toBeGreaterThan(0);

    const allPatterns = impactMap.rules.flatMap((rule: { patterns: string[] }) =>
      rule.patterns.map((pattern: string) => globToRegExp(pattern)),
    );
    const unmapped = trackedFiles!.filter(
      (file: string) => !allPatterns.some((regex: RegExp) => regex.test(file)),
    );
    expect(unmapped).toEqual([]);
  });

  it('handles zero-or-more directory segments in globToRegExp', () => {
    const e2eGlob = globToRegExp('e2e/**/*.ts');
    expect(e2eGlob.test('e2e/habits.spec.ts')).toBe(true);
    expect(e2eGlob.test('e2e/journeys/smoke.spec.ts')).toBe(true);
    expect(e2eGlob.test('e2e/a/b/c.ts')).toBe(true);
    expect(e2eGlob.test('e2e-other/habits.spec.ts')).toBe(false);
    expect(e2eGlob.test('e2e/habits.spec.js')).toBe(false);

    const leadingGlob = globToRegExp('**/*.ts');
    expect(leadingGlob.test('playwright.config.ts')).toBe(true);
    expect(leadingGlob.test('e2e/habits.spec.ts')).toBe(true);
    expect(leadingGlob.test('e2e/journeys/smoke.spec.ts')).toBe(true);
  });

  it('normalizes relative, leading ./, backslash, and repo-absolute paths', () => {
    expect(normalizeRepoPath('  .\\features\\habits\\habits.domain.ts  ')).toBe(
      'features/habits/habits.domain.ts',
    );
    expect(
      normalizeRepoPath(
        resolve(repositoryRoot, 'features', 'habits', 'habits.domain.ts'),
        repositoryRoot,
      ),
    ).toBe('features/habits/habits.domain.ts');

    const plan = buildImpactPlan({
      files: ['./features\\habits\\habits.domain.ts'],
      impactMap,
      root: repositoryRoot,
    });
    expect(plan.files).toEqual(['features/habits/habits.domain.ts']);
    expect(plan.matchedRules).toEqual(['habits']);
  });

  it('routes reboot/screens/HabitGardenScreen.tsx to habits + build-backed web E2E + concrete habit tests & e2eSpecs', () => {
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
    expect(plan.e2eSpecs).toEqual(
      expect.arrayContaining([
        'e2e/habits.spec.ts',
        'e2e/habits-day-rollover.spec.ts',
        'e2e/habit-undo-during-refresh.spec.ts',
        'e2e/habits-write-failure.spec.ts',
        'e2e/journeys/habit-lifecycle-persistence.spec.ts',
        'e2e/almanac-conservatory.spec.ts',
      ]),
    );
  });

  it('routes core/backup/backupRestore.ts to backup-and-portable with backup:qualify and portable-backup e2eSpec', () => {
    const plan = buildImpactPlan({
      files: ['core/backup/backupRestore.ts'],
      impactMap,
    });

    expect(plan.matchedRules).toContain('backup-and-portable');
    expect(plan.broadRegression).toBe(true);
    expect(plan.gates).toEqual(['qa:fast', 'backup:qualify', 'qa:sync', 'qa:full']);
    expect(plan.tests).toEqual(
      expect.arrayContaining([
        'tests/backupInventoryCoherence.test.ts',
        'tests/integration/backupRestore.test.ts',
      ]),
    );
    expect(plan.e2eSpecs).toContain('e2e/portable-backup.spec.ts');
  });

  it('routes single-module edits (habits, todos, calories) cleanly without broad regression while selecting domain e2eSpecs', () => {
    const habits = buildImpactPlan({
      files: ['features/habits/habits.domain.ts'],
      impactMap,
    });
    expect(habits.matchedRules).toEqual(['habits']);
    expect(habits.broadRegression).toBe(false);
    expect(habits.gates).toEqual(['qa:fast', 'qa:integration', 'qa:journeys']);
    expect(habits.tests).toContain('tests/habits.domain.test.ts');
    expect(habits.e2eSpecs).toEqual([
      'e2e/habits.spec.ts',
      'e2e/daily-first-view.spec.ts',
      'e2e/large-text.spec.ts',
      'e2e/rapid-progress.spec.ts',
      'e2e/habits-day-rollover.spec.ts',
      'e2e/habit-undo-during-refresh.spec.ts',
      'e2e/habits-write-failure.spec.ts',
      'e2e/journeys/habit-lifecycle-persistence.spec.ts',
      'e2e/almanac-conservatory.spec.ts',
      'e2e/dialog-choice-failure.spec.ts',
    ]);

    const todos = buildImpactPlan({
      files: ['features/todos/todos.domain.ts'],
      impactMap,
    });
    expect(todos.matchedRules).toEqual(['todos']);
    expect(todos.broadRegression).toBe(false);
    expect(todos.gates).toEqual(['qa:fast', 'qa:integration', 'qa:journeys']);
    expect(todos.e2eSpecs).toEqual([
      'e2e/todos.spec.ts',
      'e2e/daily-first-view.spec.ts',
      'e2e/large-text.spec.ts',
      'e2e/rapid-progress.spec.ts',
      'e2e/todo-quickadd-durability.spec.ts',
      'e2e/todos-day-rollover.spec.ts',
      'e2e/todos-write-failure.spec.ts',
      'e2e/almanac-conservatory.spec.ts',
      'e2e/dialog-choice-failure.spec.ts',
    ]);

    const calories = buildImpactPlan({
      files: ['features/calories/calories.domain.ts'],
      impactMap,
    });
    expect(calories.matchedRules).toEqual(['calories']);
    expect(calories.broadRegression).toBe(false);
    expect(calories.gates).toEqual(['qa:fast', 'qa:integration', 'qa:journeys']);
    expect(calories.e2eSpecs).toEqual([
      'e2e/calories.spec.ts',
      'e2e/calories-day-navigation.spec.ts',
      'e2e/calories-unsaved-draft.spec.ts',
      'e2e/calories-health-write-failure.spec.ts',
    ]);
  });

  it('routes behavioral coverage targets (assistant, theme, gamification, settings, pwa, supabase, shell, overview, studio3d, app)', () => {
    const assistant = buildImpactPlan({
      files: ['features/assistant/assistantRuntime.ts'],
      impactMap,
    });
    expect(assistant.matchedRules).toEqual(['ai-assistant']);
    expect(assistant.broadRegression).toBe(false);
    expect(assistant.e2eSpecs).toEqual(['e2e/assistant-byom-mock.spec.ts']);
    expect(assistant.tests).toEqual([
      'tests/m4AssistantTransportAndProfiles.test.ts',
      'tests/aiSecurity.test.ts',
      'tests/integration/m4AssistantBatchSafety.test.ts',
      'tests/integration/m4AssistantRuntimeAndBackup.test.ts',
    ]);
    expect(assistant.e2eCommands).toEqual([
      'npm run build:e2e && npx playwright test --project=chromium e2e/assistant-byom-mock.spec.ts',
    ]);
    const formattedAssistant = formatImpactPlan(assistant);
    expect(formattedAssistant).toContain('Required gates (executable):');
    expect(formattedAssistant).toContain('qa:journeys builds dist/ and runs @p0 journeys only');
    expect(formattedAssistant).toContain('Targeted E2E commands (executable):');
    expect(formattedAssistant).toContain('Journey tags/specs (advisory):');

    const rebootTheme = buildImpactPlan({ files: ['reboot/theme.ts'], impactMap });
    expect(rebootTheme.matchedRules).toContain('theming-and-contrast');
    expect(rebootTheme.gates).toContain('validate:themes');
    expect(rebootTheme.tests).toContain('tests/theme.registry.test.ts');
    expect(rebootTheme.e2eSpecs).toEqual(
      expect.arrayContaining([
        'e2e/theming.spec.ts',
        'e2e/theming-brand-hue.spec.ts',
        'e2e/v2-surfaces-aa.spec.ts',
      ]),
    );

    const coreTheme = buildImpactPlan({ files: ['core/theme/registry.ts'], impactMap });
    expect(coreTheme.matchedRules).toEqual(['theming-and-contrast']);
    expect(coreTheme.gates).toEqual(['qa:fast', 'validate:themes', 'qa:journeys']);

    const trophyVault = buildImpactPlan({
      files: ['reboot/screens/TrophyVaultScreen.tsx'],
      impactMap,
    });
    expect(trophyVault.matchedRules).toContain('gamification');
    expect(trophyVault.e2eSpecs).toEqual(
      expect.arrayContaining([
        'e2e/gamification.spec.ts',
        'e2e/gamification-surfaces.spec.ts',
        'e2e/reward-key-upgrade.spec.ts',
        'e2e/almanac-conservatory.spec.ts',
      ]),
    );

    const settingsScreen = buildImpactPlan({
      files: ['features/settings/SettingsScreen.tsx'],
      impactMap,
    });
    expect(settingsScreen.matchedRules).toContain('settings');
    expect(settingsScreen.matchedRules).toContain('ai-assistant');
    expect(settingsScreen.e2eSpecs).toEqual(
      expect.arrayContaining([
        'e2e/settings.spec.ts',
        'e2e/settings-v2-p18.spec.ts',
        'e2e/local-only-mode.spec.ts',
        'e2e/journeys/settings-ripple.spec.ts',
        'e2e/assistant-byom-mock.spec.ts',
      ]),
    );
    expect(settingsScreen.tests).toEqual(
      expect.arrayContaining([
        'tests/settingsRemoteUnavailable.test.ts',
        'tests/settingsRuntimeValidation.test.ts',
      ]),
    );

    const settingsSubSection = buildImpactPlan({
      files: ['features/settings/SettingsAppearanceSection.tsx'],
      impactMap,
    });
    expect(settingsSubSection.matchedRules).toEqual(['settings']);
    expect(settingsSubSection.matchedRules).not.toContain('native-ui-and-persistence');
    expect(settingsSubSection.broadRegression).toBe(false);

    const settingsAssistant = buildImpactPlan({
      files: ['features/assistant/SettingsAssistantSection.tsx'],
      impactMap,
    });
    expect(settingsAssistant.matchedRules).toEqual(['ai-assistant', 'settings']);
    expect(settingsAssistant.e2eSpecs).toContain('e2e/assistant-byom-mock.spec.ts');
    expect(settingsAssistant.e2eSpecs).toContain('e2e/settings.spec.ts');

    const sw = buildImpactPlan({ files: ['public/sw.js'], impactMap });
    expect(sw.matchedRules).toContain('pwa-and-build-pipeline');
    expect(sw.broadRegression).toBe(true);
    expect(sw.gates).toEqual(['qa:fast', 'qa:full', 'e2e:shell-upgrade']);
    expect(sw.e2eSpecs).toEqual(['e2e/pwa-update.spec.ts', 'e2e/pwa-shell-upgrade.spec.ts']);

    const releaseFactsGuard = buildImpactPlan({
      files: ['scripts/release-facts-guard.mjs'],
      impactMap,
    });
    expect(releaseFactsGuard.matchedRules).toEqual(['pwa-and-build-pipeline']);
    expect(releaseFactsGuard.tests).toContain('tests/releaseFactsGuard.test.ts');

    const aiEdgeFunction = buildImpactPlan({
      files: ['supabase/functions/parse-ai-command/index.js'],
      impactMap,
    });
    expect(aiEdgeFunction.matchedRules).toEqual(['supabase-schema-and-functions']);
    expect(aiEdgeFunction.gates).toEqual([
      'qa:fast',
      'supabase:schema:validate',
      'qa:sync',
      'qa:full',
    ]);
    expect(aiEdgeFunction.tests).toEqual(
      expect.arrayContaining([
        'tests/parseAiCommand.normalize.test.ts',
        'tests/userAiAsk.normalize.test.ts',
        'tests/aiSecurity.test.ts',
        'tests/aiEdgeLogPrivacy.test.ts',
      ]),
    );

    const rebootShell = buildImpactPlan({
      files: ['reboot/shell/RebootAppShell.tsx'],
      impactMap,
    });
    expect(rebootShell.matchedRules).toContain('reboot-web-shell');
    expect(rebootShell.e2eSpecs).toEqual(
      expect.arrayContaining([
        'e2e/navigation-history.spec.ts',
        'e2e/section-crash-isolation.spec.ts',
        'e2e/a11y.spec.ts',
        'e2e/v2-keyboard-focus.spec.ts',
        'e2e/web-console-warnings.spec.ts',
        'e2e/quick-capture-reselect-type.spec.ts',
      ]),
    );

    const overview = buildImpactPlan({
      files: ['features/overview/overview.data.ts'],
      impactMap,
    });
    expect(overview.matchedRules).toEqual(['command-and-overview']);
    expect(overview.e2eSpecs).toEqual([
      'e2e/overview.spec.ts',
      'e2e/overview-today-integrity.spec.ts',
      'e2e/daily-first-view.spec.ts',
      'e2e/large-text.spec.ts',
      'e2e/rapid-progress.spec.ts',
      'e2e/today-focus-button.spec.ts',
      'e2e/quick-capture-reselect-type.spec.ts',
    ]);

    const studio3dAsset = buildImpactPlan({
      files: ['public/studio3d/clips/pushup.json'],
      impactMap,
    });
    expect(studio3dAsset.matchedRules).toEqual(['studio-media-and-motion']);
    expect(studio3dAsset.e2eSpecs).toEqual(['e2e/workout-studio3d.spec.ts']);

    const appNotFound = buildImpactPlan({
      files: ['app/+not-found.tsx'],
      impactMap,
    });
    expect(appNotFound.matchedRules).toEqual(['native-ui-and-persistence']);
    expect(appNotFound.e2eSpecs).toEqual([
      'e2e/not-found-route.spec.ts',
      'e2e/section-crash-isolation.spec.ts',
      'e2e/a11y.spec.ts',
      'e2e/navigation-history.spec.ts',
      'e2e/enlarged-text.spec.ts',
      'e2e/zoom-and-focus.spec.ts',
      'e2e/dialog-stacking.spec.ts',
    ]);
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
    expect(ciPlan.gates).toEqual(['qa:fast', 'qa:full', 'e2e:shell-upgrade']);
  });

  it('builds project-accurate runnable commands for mixed chromium, journey, pwa, and simulation specs', () => {
    const commands = buildE2eCommands([
      'e2e/habits.spec.ts',
      'e2e/journeys/habit-lifecycle-persistence.spec.ts',
      'e2e/pwa-update.spec.ts',
      'e2e/pwa-shell-upgrade.spec.ts',
      'simulation/runner/specs/selfTest.spec.ts',
    ]);
    expect(commands).toEqual([
      'npm run build:e2e && npx playwright test --project=chromium e2e/habits.spec.ts && npx playwright test --project=journeys e2e/journeys/habit-lifecycle-persistence.spec.ts && npx playwright test --project=pwa e2e/pwa-update.spec.ts && npm run e2e:shell-upgrade',
      'npm run build:e2e:sim && npx cross-env E2E_DIST_DIR=dist-sim playwright test --project=simulation simulation/runner/specs/selfTest.spec.ts',
    ]);
  });

  it('orders gates canonically and deduplicates subsumed gates without losing coverage', () => {
    const mixed = buildImpactPlan({
      files: ['core/theme/registry.ts', 'lib/time.ts', 'unmapped/experimental.ts'],
      impactMap,
    });
    expect(mixed.broadRegression).toBe(true);
    expect(mixed.gates).toEqual(['qa:fast', 'validate:themes', 'qa:timezones', 'qa:full']);
    expect(mixed.gates.indexOf('validate:themes')).toBeLessThan(mixed.gates.indexOf('qa:full'));
    expect(mixed.gates.indexOf('qa:timezones')).toBeLessThan(mixed.gates.indexOf('qa:full'));

    expect(normalizeGates(['e2e:journeys:p0', 'qa:journeys', 'qa:fast'])).toEqual([
      'qa:fast',
      'qa:journeys',
    ]);

    expect(
      normalizeGates(['e2e:journeys', 'qa:journeys', 'build:e2e', 'qa:integration', 'qa:fast']),
    ).toEqual(['qa:fast', 'qa:integration', 'build:e2e', 'e2e:journeys']);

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

  it('fails closed in validateImpactMap() when root, scripts, or trackedFiles are missing/empty/non-git', () => {
    const sampleMap = {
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

    // Missing options altogether.
    const noOptionsErrors = validateImpactMap(sampleMap);
    expect(noOptionsErrors).toEqual(
      expect.arrayContaining([
        expect.stringContaining('Unable to load package.json scripts'),
        expect.stringContaining('Unable to collect tracked git files'),
      ]),
    );

    // Non-existent root.
    const badRootErrors = validateImpactMap(sampleMap, {
      root: resolve(repositoryRoot, '__nonexistent_dir_for_qa_impact_test__'),
    });
    expect(badRootErrors).toEqual(
      expect.arrayContaining([
        expect.stringContaining('Unable to load package.json scripts'),
        expect.stringContaining('Unable to collect tracked git files'),
      ]),
    );

    // Non-git directory with a real package.json still fails closed on missing git inventory.
    withTempDir((dir) => {
      writeFileSync(
        join(dir, 'package.json'),
        JSON.stringify({ scripts: { 'qa:fast': 'echo ok', 'qa:full': 'echo ok' } }),
      );
      const nonGitErrors = validateImpactMap(sampleMap, { root: dir });
      expect(nonGitErrors).toEqual([
        expect.stringContaining('Unable to collect tracked git files'),
      ]);
    });

    // Explicitly null or empty trackedFiles / scripts fail closed.
    expect(
      validateImpactMap(sampleMap, { scripts: ['qa:fast', 'qa:full'], trackedFiles: null }),
    ).toEqual([expect.stringContaining('Unable to collect tracked git files')]);
    expect(
      validateImpactMap(sampleMap, { scripts: ['qa:fast', 'qa:full'], trackedFiles: [] }),
    ).toEqual([expect.stringContaining('Unable to collect tracked git files')]);
    expect(
      validateImpactMap(sampleMap, {
        scripts: null,
        trackedFiles: ['features/habits/habits.domain.ts'],
      }),
    ).toEqual([expect.stringContaining('Unable to load package.json scripts')]);
  });

  it('prevents untracked files on disk from masking dead patterns, dead tests, or dead e2eSpecs', () => {
    withTempDir((dir) => {
      initTempGitRepo(dir);
      writeFileSync(
        join(dir, 'package.json'),
        JSON.stringify({
          scripts: {
            'qa:fast': 'echo fast',
            'qa:journeys': 'echo journeys',
            'qa:full': 'echo full',
          },
        }),
      );
      mkdirSync(join(dir, 'features', 'habits'), { recursive: true });
      mkdirSync(join(dir, 'tests'), { recursive: true });
      mkdirSync(join(dir, 'e2e'), { recursive: true });
      writeFileSync(join(dir, 'features', 'habits', 'tracked.ts'), 'export const a = 1;\n');
      execFileSync('git', ['add', 'package.json', 'features/habits/tracked.ts'], {
        cwd: dir,
        stdio: 'ignore',
      });
      execFileSync('git', ['commit', '-m', 'init'], { cwd: dir, stdio: 'ignore' });

      // Create UNTRACKED files on disk in the git repo.
      writeFileSync(join(dir, 'features', 'habits', 'untracked-only.ts'), 'export const b = 2;\n');
      writeFileSync(join(dir, 'tests', 'untracked.test.ts'), 'export {};\n');
      writeFileSync(join(dir, 'e2e', 'untracked.spec.ts'), 'export {};\n');

      const tracked = collectTrackedFiles(dir);
      expect(tracked).toEqual(['features/habits/tracked.ts', 'package.json']);

      const errors = validateImpactMap(
        {
          schemaVersion: 1,
          default: { gates: ['qa:fast', 'qa:full'] },
          rules: [
            {
              id: 'untracked-mask-check',
              patterns: [
                'package.json',
                'features/habits/tracked.ts',
                'features/habits/untracked-only.ts',
              ],
              gates: ['qa:fast', 'qa:journeys'],
              tests: ['tests/untracked.test.ts'],
              e2eSpecs: ['e2e/untracked.spec.ts'],
            },
          ],
        },
        { root: dir },
      );

      expect(errors).toEqual([
        'rules[0] (untracked-mask-check) pattern matches no tracked files: features/habits/untracked-only.ts',
        'rules[0] (untracked-mask-check) test entry is not a tracked file: tests/untracked.test.ts',
        'rules[0] (untracked-mask-check) e2eSpec entry is not a tracked file: e2e/untracked.spec.ts',
      ]);
    });
  });

  it('rejects dead patterns, unknown scripts, unmapped tracked files, and invalid schema fields', () => {
    const scripts = ['qa:fast', 'qa:full'];
    const trackedFiles = ['features/habits/habits.domain.ts', 'docs/unmapped-guide.md'];

    const unmappedErrors = validateImpactMap(
      {
        schemaVersion: 1,
        default: { gates: ['qa:fast', 'qa:full'] },
        rules: [
          {
            id: 'sample',
            patterns: ['features/habits/**'],
            gates: ['qa:fast'],
          },
        ],
      },
      { scripts, trackedFiles },
    );
    expect(unmappedErrors).toEqual(['Unmapped tracked files (1): docs/unmapped-guide.md']);

    const deadAndUnknownErrors = validateImpactMap(
      {
        schemaVersion: 1,
        default: { gates: ['qa:fast', 'qa:does-not-exist'] },
        rules: [
          {
            id: 'bad-rule',
            patterns: ['features/habits/**', 'docs/**', 'tests/nonExistent*.test.ts'],
            gates: ['qa:also-missing'],
            broadRegression: 'yes',
          },
        ],
      },
      { scripts, trackedFiles },
    );
    expect(deadAndUnknownErrors).toEqual([
      'default.gates references unknown package.json script: qa:does-not-exist',
      'rules[0] (bad-rule) broadRegression must be a boolean',
      'rules[0] (bad-rule) pattern matches no tracked files: tests/nonExistent*.test.ts',
      'rules[0] (bad-rule) references unknown package.json script: qa:also-missing',
    ]);
  });

  it('rejects all build-less E2E gates, invalid e2eSpecs, prose journeys, and integration tests without integration gates', () => {
    const scripts = [
      'qa:fast',
      'qa:full',
      'build:e2e',
      'build:e2e:sim',
      'e2e',
      'visual',
      'e2e:simulation',
      'e2e:shell-upgrade',
      'e2e:journeys',
      'e2e:journeys:p0',
      'e2e:sync',
    ];
    const trackedFiles = [
      'features/habits/habits.domain.ts',
      'tests/habits.domain.test.ts',
      'tests/integration/habitConcurrency.test.ts',
      'e2e/habits.spec.ts',
    ];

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
          {
            id: 'bare-e2e',
            patterns: ['features/habits/**'],
            gates: ['qa:fast', 'e2e'],
          },
          {
            id: 'bare-visual',
            patterns: ['features/habits/**'],
            gates: ['qa:fast', 'visual'],
          },
          {
            id: 'bare-sim',
            patterns: ['features/habits/**'],
            gates: ['qa:fast', 'e2e:simulation'],
          },
          {
            id: 'bare-shell-upgrade',
            patterns: ['features/habits/**'],
            gates: ['qa:fast', 'e2e:shell-upgrade'],
          },
        ],
      },
      { scripts, trackedFiles, checkCoverage: false },
    );
    expect(gateErrors).toEqual([
      'rules[0] (bare-p0) must use qa:journeys instead of build-less e2e:journeys:p0',
      'rules[1] (bare-sync) must use qa:sync instead of build-less e2e:sync',
      'rules[2] (bare-journeys) references e2e:journeys without build:e2e prerequisite',
      'rules[3] (bare-e2e) references e2e without build:e2e prerequisite',
      'rules[4] (bare-visual) references visual without build:e2e prerequisite',
      'rules[5] (bare-sim) references e2e:simulation without build:e2e:sim prerequisite',
      'rules[6] (bare-shell-upgrade) references e2e:shell-upgrade without build:e2e prerequisite',
    ]);

    const contractErrors = validateImpactMap(
      {
        schemaVersion: 1,
        default: { gates: ['qa:fast', 'qa:full'] },
        rules: [
          {
            id: 'bad-contracts',
            patterns: ['features/habits/**', 'tests/integration/*.test.ts', 'e2e/*.spec.ts'],
            gates: ['qa:fast'],
            tests: [
              'tests/habits.domain.test.ts',
              'tests/habits*.test.ts',
              'tests/does-not-exist.test.ts',
              'tests/integration/habitConcurrency.test.ts',
            ],
            e2eSpecs: [
              'e2e/habits.spec.ts',
              'e2e/habits*.spec.ts',
              'tests/habits.domain.test.ts',
              'e2e/missing.spec.ts',
            ],
            journeys: ['@p0', 'free-text prose', 'e2e/journeys/missing.spec.ts'],
          },
        ],
      },
      { scripts, trackedFiles, checkCoverage: false },
    );
    expect(contractErrors).toEqual([
      'rules[0] (bad-contracts) test entry is not matched by any rule pattern: tests/habits.domain.test.ts',
      'rules[0] (bad-contracts) test entry must not contain glob wildcards: tests/habits*.test.ts',
      'rules[0] (bad-contracts) test entry is not a tracked file: tests/does-not-exist.test.ts',
      'rules[0] (bad-contracts) lists integration test tests/integration/habitConcurrency.test.ts without an integration gate (qa:integration, test, or qa:full)',
      'rules[0] (bad-contracts) e2eSpec entry must not contain glob wildcards: e2e/habits*.spec.ts',
      'rules[0] (bad-contracts) e2eSpec entry must be a .spec.ts file under e2e/ or simulation/runner/specs/: tests/habits.domain.test.ts',
      'rules[0] (bad-contracts) e2eSpec entry is not a tracked file: e2e/missing.spec.ts',
      'rules[0] (bad-contracts) declares e2eSpecs without a build-backed E2E gate',
      'rules[0] (bad-contracts) journey entry must be a real Playwright @tag or tracked e2e/journeys/*.spec.ts path: free-text prose',
      'rules[0] (bad-contracts) journey spec is not a tracked file: e2e/journeys/missing.spec.ts',
    ]);
  });

  it('fails fast in collectGitFiles() on invalid base ref or non-git directory', () => {
    expect(() =>
      collectGitFiles({ root: repositoryRoot, base: 'nonexistent-ref-for-qa-impact-test' }),
    ).toThrow(/git rev-parse --verify/);

    withTempDir((dir) => {
      expect(() => collectGitFiles({ root: dir })).toThrow(/git diff/);
    });
  });

  it('parses CLI flags cleanly and exits non-zero on invalid flags or bad git base refs', () => {
    expect(parseQaImpactArgs(['--validate'])).toEqual({
      validate: true,
      json: false,
      base: null,
      hasExplicitFiles: false,
      files: [],
      error: null,
    });
    expect(parseQaImpactArgs(['--files', './foo.ts', '--base', 'HEAD'])).toEqual({
      validate: false,
      json: false,
      base: 'HEAD',
      hasExplicitFiles: true,
      files: ['./foo.ts'],
      error: null,
    });
    expect(parseQaImpactArgs(['--base=HEAD', '--json'])).toEqual({
      validate: false,
      json: true,
      base: 'HEAD',
      hasExplicitFiles: false,
      files: [],
      error: null,
    });
    expect(parseQaImpactArgs(['--bogus']).error).toContain('Unknown or unexpected argument');
    expect(parseQaImpactArgs(['--base']).error).toContain('--base requires a git ref value');
    expect(parseQaImpactArgs(['--base', '--json']).error).toContain(
      '--base requires a git ref value',
    );
    expect(parseQaImpactArgs(['--base=']).error).toContain('--base requires a git ref value');
    expect(parseQaImpactArgs(['--files']).error).toContain(
      '--files requires at least one file path',
    );

    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(runQaImpactCli(['--validate'], repositoryRoot)).toBe(0);
      expect(runQaImpactCli(['--base=HEAD', '--json'], repositoryRoot)).toBe(0);
      expect(runQaImpactCli(['--bogus'], repositoryRoot)).toBe(1);
      expect(runQaImpactCli(['--base'], repositoryRoot)).toBe(1);
      expect(runQaImpactCli(['--base', 'nonexistent-ref-for-qa-impact-test'], repositoryRoot)).toBe(
        1,
      );

      logSpy.mockClear();
      expect(
        runQaImpactCli(
          ['--files', '.\\features\\habits\\habits.domain.ts', '--base', 'HEAD', '--json'],
          repositoryRoot,
        ),
      ).toBe(0);
      const parsedOutput = JSON.parse(String(logSpy.mock.calls[0]?.[0] ?? '{}'));
      expect(parsedOutput.files).toEqual(['features/habits/habits.domain.ts']);
      expect(parsedOutput.matchedRules).toEqual(['habits']);
      expect(parsedOutput.e2eSpecs).toContain('e2e/habits.spec.ts');
    } finally {
      logSpy.mockRestore();
      errSpy.mockRestore();
    }
  });
});
