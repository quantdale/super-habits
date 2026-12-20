import path from 'node:path';
import tseslint from '@typescript-eslint/eslint-plugin';
import { ESLint, type Linter } from 'eslint';
import { beforeAll, describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '..');

describe('ESLint architectural layering rules', () => {
  let eslint: ESLint;

  beforeAll(async () => {
    // Load the real eslint.config.mjs verbatim, only turning off type-checked
    // rules / projectService so synthetic in-memory file paths lint fast
    // without requiring files on disk or spinning up a TS program. All
    // `no-restricted-imports` rules, `files`, and `ignores` come directly from
    // eslint.config.mjs.
    const disableTypeChecked = tseslint.configs['flat/disable-type-checked'] as Linter.Config;
    eslint = new ESLint({
      cwd: REPO_ROOT,
      overrideConfigFile: path.join(REPO_ROOT, 'eslint.config.mjs'),
      overrideConfig: [
        disableTypeChecked,
        {
          files: ['**/*.ts', '**/*.tsx', '**/*.d.ts'],
          languageOptions: {
            parserOptions: {
              projectService: false,
            },
          },
          rules: {
            '@typescript-eslint/no-floating-promises': 'off',
            '@typescript-eslint/no-misused-promises': 'off',
          },
        },
      ],
    });
    // Warm ESLint's lazy flat-config + parser load in beforeAll so the first
    // test case never trips Vitest's default 5s timeout under parallel load.
    await eslint.lintText('export {};\n', {
      filePath: path.join(REPO_ROOT, 'reboot/screens/Example.tsx'),
    });
  }, 30_000);

  async function restrictedImportMessages(code: string, relativeFilePath: string) {
    const [result] = await eslint.lintText(code, {
      filePath: path.join(REPO_ROOT, relativeFilePath),
    });
    const fatalErrors = result.messages.filter((m) => m.fatal);
    expect(fatalErrors).toEqual([]);
    return result.messages.filter((m) => m.ruleId === 'no-restricted-imports');
  }

  it('blocks reboot UI files from importing @/core/db/client', async () => {
    const violations = await restrictedImportMessages(
      "import { getDatabase } from '@/core/db/client';\nexport const fn = () => getDatabase;\n",
      'reboot/screens/Example.tsx',
    );
    expect(violations).toHaveLength(1);
    expect(violations[0]?.severity).toBe(2);
    expect(violations[0]?.message).toContain('DB client');
  });

  it('blocks reboot UI files from importing core/db/client via relative path', async () => {
    const violations = await restrictedImportMessages(
      "import { getDatabase } from '../../core/db/client';\nexport const fn = () => getDatabase;\n",
      'reboot/screens/Example.tsx',
    );
    expect(violations).toHaveLength(1);
    expect(violations[0]?.severity).toBe(2);
    expect(violations[0]?.message).toContain('DB client');
  });

  it('blocks reboot UI files from importing expo-sqlite directly', async () => {
    const violations = await restrictedImportMessages(
      "import * as SQLite from 'expo-sqlite';\nexport const fn = () => SQLite;\n",
      'reboot/screens/Example.tsx',
    );
    expect(violations).toHaveLength(1);
    expect(violations[0]?.severity).toBe(2);
    expect(violations[0]?.message).toContain('expo-sqlite');
  });

  it('blocks domain files from importing relative *.data modules', async () => {
    const violations = await restrictedImportMessages(
      "import { listHabits } from './habits.data';\nexport const fn = () => listHabits;\n",
      'features/habits/example.domain.ts',
    );
    expect(violations).toHaveLength(1);
    expect(violations[0]?.severity).toBe(2);
    expect(violations[0]?.message).toContain('feature data layers');
  });

  it('blocks domain files from importing @/reboot/** modules', async () => {
    const violations = await restrictedImportMessages(
      "import { useRebootData } from '@/reboot/store/useRebootData';\nexport const fn = () => useRebootData;\n",
      'features/habits/example.domain.ts',
    );
    expect(violations).toHaveLength(1);
    expect(violations[0]?.severity).toBe(2);
    expect(violations[0]?.message).toContain('reboot/');
  });

  it('blocks domain files from importing core/ via relative path', async () => {
    const violations = await restrictedImportMessages(
      "import { getDatabase } from '../../core/db/client';\nexport const fn = () => getDatabase;\n",
      'features/habits/example.domain.ts',
    );
    expect(violations).toHaveLength(1);
    expect(violations[0]?.severity).toBe(2);
    expect(violations[0]?.message).toContain('core/');
  });

  it('blocks lib/ files from importing @/features/** modules', async () => {
    const violations = await restrictedImportMessages(
      "import { listHabits } from '@/features/habits/habits.data';\nexport const fn = () => listHabits;\n",
      'lib/example.ts',
    );
    expect(violations).toHaveLength(1);
    expect(violations[0]?.severity).toBe(2);
    expect(violations[0]?.message).toContain('feature modules');
  });

  it('blocks lib/ files from importing @/reboot/** modules', async () => {
    const violations = await restrictedImportMessages(
      "import { REBOOT_COLORS } from '@/reboot/theme';\nexport const fn = () => REBOOT_COLORS;\n",
      'lib/example.ts',
    );
    expect(violations).toHaveLength(1);
    expect(violations[0]?.severity).toBe(2);
    expect(violations[0]?.message).toContain('reboot/');
  });

  it('blocks lib/*.tsx files from relative imports into features/ and core/', async () => {
    const violations = await restrictedImportMessages(
      "import { listHabits } from '../features/habits/habits.data';\nimport { getDatabase } from '../core/db/client';\nexport const fn = () => [listHabits, getDatabase];\n",
      'lib/example.tsx',
    );
    expect(violations).toHaveLength(2);
    expect(violations.every((v) => v.severity === 2)).toBe(true);
  });

  it('allows reboot UI files to import feature domain modules', async () => {
    const violations = await restrictedImportMessages(
      "import { calculateHabitStreak } from '@/features/habits/habits.domain';\nexport const fn = () => calculateHabitStreak;\n",
      'reboot/screens/Example.tsx',
    );
    expect(violations).toEqual([]);
  });

  it('allows type-only expo-sqlite imports for DI handles while blocking runtime imports', async () => {
    const typeOnlyViolations = await restrictedImportMessages(
      "import type * as SQLite from 'expo-sqlite';\nexport type DbGetter = () => Promise<SQLite.SQLiteDatabase>;\n",
      'core/storage/Example.ts',
    );
    expect(typeOnlyViolations).toEqual([]);

    const runtimeViolations = await restrictedImportMessages(
      "import { openDatabaseAsync } from 'expo-sqlite';\nexport const fn = () => openDatabaseAsync;\n",
      'core/storage/Example.ts',
    );
    expect(runtimeViolations).toHaveLength(1);
    expect(runtimeViolations[0]?.severity).toBe(2);
  });
});
