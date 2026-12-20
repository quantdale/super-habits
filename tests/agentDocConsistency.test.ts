import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * Agent-facing docs must quote the values the code actually uses.
 *
 * The 2026-12-06 production-readiness audit (RA-DOC-01, WP-00) found
 * `CLAUDE.md` still saying schema 25 while the code was at 27, a wrong
 * bootstrap order, a missing cloud flag and a CI cron described as "weekday".
 * The original guard was deleted in #95, so the drift went unnoticed.
 *
 * Every expected value here is DERIVED FROM SOURCE (never hard-coded), so a
 * legitimate change to the code fails this test until the docs follow.
 */

const root = resolve(__dirname, '..');
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');

const SCHEMA_DOCS = [
  'CLAUDE.md',
  'AGENTS.md',
  '.cursor/rules/superhabits-rules.mdc',
  '.cursor/agents/data-agent.md',
  '.github/copilot-instructions.md',
  '.agents/agents/data-agent.md',
  '.agents/skills/db-and-sync-invariants/SKILL.md',
  '.cursor/skills/db-and-sync-invariants/SKILL.md',
];

const AGENT_CURSOR_PARITY_PAIRS = [
  'skills/db-and-sync-invariants/SKILL.md',
  'skills/feature-module-pattern/SKILL.md',
  'skills/rn-expo-conventions/SKILL.md',
  'agents/data-agent.md',
  'agents/feature-agent.md',
];

const DELETED_SYMBOL_GUARD_DOCS = [
  'AGENTS.md',
  'CLAUDE.md',
  '.cursor/rules/superhabits-rules.mdc',
  '.github/copilot-instructions.md',
  'docs/PROJECT_STRUCTURE_MAP.md',
  '.agents/agents/feature-agent.md',
  '.agents/skills/feature-module-pattern/SKILL.md',
  '.agents/skills/rn-expo-conventions/SKILL.md',
];

const E2E_PROJECT_DOCS: { doc: string; linePattern: RegExp }[] = [
  { doc: 'AGENTS.md', linePattern: /^npm run e2e\s+#/ },
  { doc: '.cursor/rules/superhabits-rules.mdc', linePattern: /^- `npm run e2e`\s/ },
  { doc: 'e2e/README.md', linePattern: /^- `npm run e2e`\s/ },
];

const NO_MANUAL_SW_BUMP_DOCS = [
  'CLAUDE.md',
  'AGENTS.md',
  'public/sw.js',
  '.cursor/rules/superhabits-rules.mdc',
  '.github/copilot-instructions.md',
];

const AGENTS_MD_MAX_BYTES = 24 * 1024;

function expectedSchemaVersion(): number {
  const match = /const EXPECTED_SCHEMA_VERSION = (\d+);/.exec(read('core/db/client.ts'));
  if (!match) throw new Error('EXPECTED_SCHEMA_VERSION not found in core/db/client.ts');
  return Number(match[1]);
}

function walkTs(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(join(root, dir))) {
    if (name === '__tests__' || name === 'node_modules') continue;
    const rel = join(dir, name);
    if (statSync(join(root, rel)).isDirectory()) walkTs(rel, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(rel);
  }
  return out;
}

describe('agent doc consistency', () => {
  it('quotes the current schema version and next migration block', () => {
    const version = expectedSchemaVersion();
    for (const doc of SCHEMA_DOCS) {
      const text = read(doc);
      const quoted = [...text.matchAll(/schema(?: version)?(?: is|:)?\s*\*\*v?(\d+)\*\*/gi)].map(
        (m) => Number(m[1]),
      );
      expect(quoted.length, `${doc} quotes no schema version`).toBeGreaterThan(0);
      expect(quoted, `${doc} quotes a stale schema version`).toEqual(quoted.map(() => version));
      const quotedConstants = [...text.matchAll(/EXPECTED_SCHEMA_VERSION\s*=\s*(\d+)/g)].map((m) =>
        Number(m[1]),
      );
      if (quotedConstants.length > 0) {
        expect(quotedConstants, `${doc} quotes a stale EXPECTED_SCHEMA_VERSION`).toEqual(
          quotedConstants.map(() => version),
        );
      }
      expect(text, `${doc} names the wrong next migration block`).toContain(
        `version < ${version + 1}`,
      );
    }
  });

  it('describes the cloud gate flag that lib/cloudAccount.ts reads', () => {
    const match = /CLOUD_ACCOUNT_FLAG = '([A-Z_]+)'/.exec(read('lib/cloudAccount.ts'));
    expect(match).not.toBeNull();
    for (const doc of ['CLAUDE.md', 'AGENTS.md']) {
      expect(read(doc), `${doc} omits the cloud gate flag`).toContain(match![1]);
    }
  });

  it('lists exactly the Playwright projects that `npm run e2e` runs', () => {
    const script = JSON.parse(read('package.json')).scripts.e2e as string;
    const projects = [...script.matchAll(/--project=([\w-]+)/g)].map((m) => m[1]);
    expect(projects.length).toBeGreaterThan(0);
    const expected = [...projects].sort();

    for (const { doc, linePattern } of E2E_PROJECT_DOCS) {
      const line = read(doc)
        .split(/\r?\n/)
        .find((l) => linePattern.test(l));
      expect(line, `${doc} has no \`npm run e2e\` command line`).toBeDefined();
      const described = /\(([^)]*)\)/.exec(line!)?.[1] ?? '';
      const named = described
        .replace(/`/g, '')
        .replace(/\bprojects?\b/gi, '')
        .split(/[+,]/)
        .map((s) => s.trim())
        .filter(Boolean);
      expect([...named].sort(), `${doc} Playwright projects diverge from package.json`).toEqual(
        expected,
      );
    }
  });

  it('quotes the CI schedule from ci.yml', () => {
    const cron = /cron: '([^']+)'/.exec(read('.github/workflows/ci.yml'))?.[1];
    expect(cron).toBeDefined();
    const everyDay = /^\S+ \S+ \* \* \*$/.test(cron!);
    for (const doc of ['AGENTS.md', 'docs/HANDOFF.md']) {
      const text = read(doc);
      expect(text, `${doc} does not quote the CI cron`).toContain(cron!);
      if (everyDay) {
        expect(text, `${doc} calls a daily cron "weekday"`).not.toMatch(/weekday schedule/i);
      }
    }
  });

  it('never tells agents to bump the generated CACHE_VERSION by hand', () => {
    for (const doc of NO_MANUAL_SW_BUMP_DOCS) {
      expect(read(doc), doc).not.toMatch(/bump (it|CACHE_VERSION) on every/i);
    }
  });

  it('lists every createId prefix used in app code in the AGENTS.md table', () => {
    const used = new Set<string>();
    for (const dir of ['app', 'core', 'features', 'lib', 'reboot']) {
      for (const file of walkTs(dir)) {
        for (const m of read(file).matchAll(/createId\(\s*['"]([a-z_]+)['"]/g)) used.add(m[1]);
      }
    }
    const agents = read('AGENTS.md');
    const tableStart = agents.indexOf('## Entity ID Prefixes');
    const table = agents.slice(tableStart, agents.indexOf('\n## ', tableStart + 1));
    const missing = [...used].filter((p) => !table.includes(`\`${p}\``)).sort();
    expect(missing, 'prefixes missing from the AGENTS.md prefix table').toEqual([]);
  });

  it('keeps .agents/ and .cursor/ skill and agent mirrors byte-identical', () => {
    for (const rel of AGENT_CURSOR_PARITY_PAIRS) {
      const agentsBytes = readFileSync(join(root, '.agents', rel));
      const cursorBytes = readFileSync(join(root, '.cursor', rel));
      expect(
        agentsBytes.equals(cursorBytes),
        `.agents/${rel} (${agentsBytes.length}B) and .cursor/${rel} (${cursorBytes.length}B) are not byte-identical`,
      ).toBe(true);
    }
  });

  it('keeps AGENTS.md within the 24 KB context-budget ceiling', () => {
    const agentsMd = read('AGENTS.md');
    const byteLength = Buffer.byteLength(agentsMd, 'utf8');
    expect(
      byteLength,
      `AGENTS.md is ${byteLength} bytes (ceiling: ${AGENTS_MD_MAX_BYTES} bytes)`,
    ).toBeLessThanOrEqual(AGENTS_MD_MAX_BYTES);
  });

  it('never references deleted GlobalCommandCenterHost or openCommand in active entry docs', () => {
    for (const doc of DELETED_SYMBOL_GUARD_DOCS) {
      expect(
        read(doc),
        `${doc} references deleted symbol GlobalCommandCenterHost or openCommand`,
      ).not.toMatch(/\b(GlobalCommandCenterHost|openCommand)\b/);
    }
  });
});
