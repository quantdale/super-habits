import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  findGateFiles,
  findStaleEntries,
  findUnregistered,
  isScannableFile,
  parseRegisterEntries,
  runQuarantineRegisterParity,
  stripComments,
} from '../scripts/quarantine-register-parity.mjs';

const repositoryRoot = resolve(__dirname, '..');

describe('quarantine-register-parity guard', () => {
  it('scans e2e, tests, core/**/__tests__, and simulation/runner/specs only', () => {
    expect(isScannableFile('e2e/habits.spec.ts')).toBe(true);
    expect(isScannableFile('e2e/journeys/new-phone.spec.ts')).toBe(true);
    expect(isScannableFile('tests/habits.domain.test.ts')).toBe(true);
    expect(isScannableFile('tests/integration/migrations.test.ts')).toBe(true);
    expect(isScannableFile('core/__tests__/foo.test.ts')).toBe(true);
    expect(isScannableFile('core/sync/__tests__/supabase.adapter.test.ts')).toBe(true);
    expect(isScannableFile('simulation/runner/specs/selfTest.spec.ts')).toBe(true);

    expect(isScannableFile('e2e/helpers/journey.ts')).toBe(false);
    expect(isScannableFile('core/db/client.ts')).toBe(false);
    expect(isScannableFile('core/sync/sync.engine.ts')).toBe(false);
    expect(isScannableFile('simulation/runner/cli.ts')).toBe(false);
    expect(isScannableFile('docs/testing/known-gaps.md')).toBe(false);
  });

  it('detects all expanded Playwright and Vitest skip/fixme/todo gate patterns', () => {
    const cases: [string, string][] = [
      ['e2e/a.spec.ts', 'test.fixme(true, "reason");'],
      ['e2e/b.spec.ts', 'test.skip(true, "reason");'],
      ['e2e/c.spec.ts', 'test.todo("later");'],
      ['e2e/d.spec.ts', 'test.describe.skip("suite", () => {});'],
      ['e2e/e.spec.ts', 'test.describe.fixme("suite", () => {});'],
      ['tests/f.test.ts', 'describe.skip("suite", () => {});'],
      ['tests/g.test.ts', 'describe.skipIf(cond)("suite", () => {});'],
      ['tests/h.test.ts', 'it.skip("case", () => {});'],
      ['tests/i.test.ts', 'it.skipIf(cond)("case", () => {});'],
      ['tests/j.test.ts', 'it.todo("case");'],
      ['tests/k.test.ts', 'it.fails("case", () => {});'],
      ['core/__tests__/l.test.ts', 'xit("case", () => {});'],
      ['simulation/runner/specs/m.spec.ts', 'xdescribe("suite", () => {});'],
    ];

    const files = new Map(cases);
    const stems = findGateFiles(files);
    expect(stems).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm']);
    expect(findUnregistered(stems, [])).toEqual(stems);
  });

  it('ignores comments, string literals, and partial identifier matches like process.exit()', () => {
    const files = new Map<string, string>([
      [
        'tests/clean.test.ts',
        [
          '// it.skip("commented out", () => {});',
          '/* test.fixme(true, "block comment"); xdescribe("no", () => {}); */',
          'const msg = "do not call it.skip() or test.todo() or describe.skip()";',
          'const tpl = `also ignore xit() inside template text`;',
          'process.exit(1);',
          'helper.wait.skip("not a test gate");',
        ].join('\n'),
      ],
    ]);

    expect(findGateFiles(files)).toEqual([]);
  });

  it('still detects real gate calls after regex literals containing quotes and inside template expressions', () => {
    const source = [
      'const route = "**/*.supabase.co/**"; // trailing comment',
      'const cleaned = name.replace(/["\']/g, "");',
      'const s = `prefix ${it.skip("real", () => {})}`;',
    ].join('\n');

    expect(stripComments(source)).toContain('"**/*.supabase.co/**"');
    expect(stripComments(source)).not.toContain('trailing comment');
    expect(findGateFiles(new Map([['tests/expr.test.ts', source]]))).toEqual(['expr']);
  });

  it('flags a stale open register entry even when its test file still exists with no gate call', () => {
    const registerText = [
      '### 23. Stale entry',
      '',
      '**Gate site:** `e2e/navigation-history.spec.ts`',
      '',
      '### 24. Active entry',
      '',
      '**Gate site:** `e2e/active-gate.spec.ts`',
    ].join('\r\n');

    const files = new Map<string, string>([
      ['e2e/navigation-history.spec.ts', 'test("runs ungated", () => {});'],
      ['e2e/active-gate.spec.ts', 'test.skip(true, "active gate");'],
    ]);

    const entries = parseRegisterEntries(registerText);
    const activeGateStems = findGateFiles(files);

    expect(activeGateStems).toEqual(['active-gate']);
    expect(findUnregistered(activeGateStems, entries)).toEqual([]);
    const stale = findStaleEntries(entries, activeGateStems);
    expect(stale.map((entry: { stem: string }) => entry.stem)).toEqual(['navigation-history']);
  });

  it('ignores Former gate site lines and prose mentions without Gate site', () => {
    const registerText = [
      '### 23. Historical closed entry',
      '',
      '**Former gate site:** `e2e/navigation-history.spec.ts`',
      '',
      'Prose mention of `tests/foo.test.ts` without a structured line.',
    ].join('\n');

    expect(parseRegisterEntries(registerText)).toEqual([]);
  });

  it('fails CLI parity on temp fixtures with stale entries or unregistered core/simulation gates', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const fixtureRoot = mkdtempSync(join(tmpdir(), 'quarantine-parity-'));

    try {
      mkdirSync(join(fixtureRoot, 'docs', 'testing'), { recursive: true });
      mkdirSync(join(fixtureRoot, 'e2e'), { recursive: true });
      mkdirSync(join(fixtureRoot, 'tests'), { recursive: true });
      mkdirSync(join(fixtureRoot, 'core', 'sync', '__tests__'), { recursive: true });
      mkdirSync(join(fixtureRoot, 'simulation', 'runner', 'specs'), { recursive: true });

      // Negative control 1: stale register entry whose file exists without a gate call.
      writeFileSync(
        join(fixtureRoot, 'e2e', 'ungated.spec.ts'),
        'test("runs cleanly", () => {});\n',
      );
      writeFileSync(
        join(fixtureRoot, 'docs', 'testing', 'known-gaps.md'),
        '### 1. Stale\n\n**Gate site:** `e2e/ungated.spec.ts`\n',
      );
      expect(runQuarantineRegisterParity(fixtureRoot)).toBe(1);

      // Negative control 2: unregistered it.skip inside core/sync/__tests__.
      writeFileSync(join(fixtureRoot, 'docs', 'testing', 'known-gaps.md'), '# Empty\n');
      writeFileSync(
        join(fixtureRoot, 'core', 'sync', '__tests__', 'coreGate.test.ts'),
        'it.skip("unregistered core skip", () => {});\n',
      );
      expect(runQuarantineRegisterParity(fixtureRoot)).toBe(1);

      // Negative control 3: unregistered test.todo inside simulation/runner/specs.
      rmSync(join(fixtureRoot, 'core', 'sync', '__tests__', 'coreGate.test.ts'));
      writeFileSync(
        join(fixtureRoot, 'simulation', 'runner', 'specs', 'simGate.spec.ts'),
        'test.todo("unregistered sim todo");\n',
      );
      expect(runQuarantineRegisterParity(fixtureRoot)).toBe(1);

      // Registering the simulation gate passes cleanly.
      writeFileSync(
        join(fixtureRoot, 'docs', 'testing', 'known-gaps.md'),
        '### 1. Sim todo\n\n**Gate site:** `simulation/runner/specs/simGate.spec.ts`\n',
      );
      expect(runQuarantineRegisterParity(fixtureRoot)).toBe(0);
    } finally {
      errorSpy.mockRestore();
      logSpy.mockRestore();
      rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it('passes parity against the live repository', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(runQuarantineRegisterParity(repositoryRoot)).toBe(0);
    } finally {
      logSpy.mockRestore();
      errorSpy.mockRestore();
    }
  });
});
