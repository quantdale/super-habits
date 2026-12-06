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
];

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
      const quoted = [...text.matchAll(/schema version(?: is|:)?\s*\*\*(\d+)\*\*/gi)].map((m) =>
        Number(m[1]),
      );
      expect(quoted.length, `${doc} quotes no schema version`).toBeGreaterThan(0);
      expect(quoted, `${doc} quotes a stale schema version`).toEqual(quoted.map(() => version));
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
    const line = read('AGENTS.md')
      .split('\n')
      .find((l) => /^npm run e2e\s+#/.test(l));
    expect(line, 'AGENTS.md has no `npm run e2e` command line').toBeDefined();
    const described = /\(([^)]*)\)/.exec(line!)?.[1] ?? '';
    const named = described
      .replace(/projects?/g, '')
      .split(/[+,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    expect([...named].sort()).toEqual([...projects].sort());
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
    for (const doc of ['CLAUDE.md', 'AGENTS.md', 'public/sw.js']) {
      expect(read(doc), doc).not.toMatch(/bump (it|CACHE_VERSION) on every/i);
    }
  });

  it('lists every createId prefix used in app code in the AGENTS.md table', () => {
    const used = new Set<string>();
    for (const dir of ['app', 'core', 'features', 'lib']) {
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
});
