import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Vercel Git deployment rules.
 *
 * RA-OPS-01: a push to `main` integrates source but must not publish it.
 * Require the Git deployment hold until production promotion is independently
 * gated and authorized. Keep previews on branches not explicitly held.
 * Vercel treats any matching `true` rule as enabling deployments.
 *
 * LIMIT: this is a configuration-shape test. It cannot detect dashboard Git
 * toggles or non-Git release paths (`vercel --prod`, Promote to Production).
 */

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const vercelConfigPath = resolve(repositoryRoot, 'vercel.json');

type VercelConfig = {
  $schema?: string;
  buildCommand?: string;
  outputDirectory?: string;
  git?: { deploymentEnabled?: boolean | Record<string, boolean> };
  rewrites?: { source: string; destination: string }[];
  headers?: { source: string; headers: { key: string; value: string }[] }[];
};

function readVercelConfig(): VercelConfig {
  return JSON.parse(readFileSync(vercelConfigPath, 'utf8')) as VercelConfig;
}

describe('Vercel Git deployment rules', () => {
  it('holds automatic production deployment on main without disabling previews', () => {
    const config = readVercelConfig();
    expect(config.git).toBeDefined();
    const enabled = config.git?.deploymentEnabled;
    // The boolean `false` form would disable every branch; the per-branch form
    // is deliberate.
    expect(typeof enabled).toBe('object');
    expect(enabled).not.toBe(false);
    expect(enabled).toHaveProperty('main', false);
  });

  it('disables Git-triggered deployments for bot and campaign branches', () => {
    // Bot-fix and campaign/frontend-v3 namespaces are never reviewed through
    // PR previews and must not consume build minutes or create deployments.
    // These rules are per-branch minimatch patterns; every one must stay
    // `false` — see the precedence note below.
    const enabled = readVercelConfig().git?.deploymentEnabled as Record<string, boolean>;
    expect(enabled['snyk-fix-*']).toBe(false);
    expect(enabled['campaign/*']).toBe(false);
    expect(enabled['frontend-v3-*']).toBe(false);
  });

  it('contains no true rule that could re-enable a disabled namespace', () => {
    const enabled = readVercelConfig().git?.deploymentEnabled;
    expect(typeof enabled).toBe('object');
    const rules = enabled as Record<string, boolean>;
    // The exact-key assertion in the last test is the load-bearing guard (any
    // added rule fails it); this states the intent: a `true` rule matching a
    // disabled namespace would re-enable it, so no rule may be `true` at all.
    const trueRules = Object.entries(rules)
      .filter(([, value]) => value === true)
      .map(([pattern]) => pattern);
    expect(trueRules).toEqual([]);
  });

  it('preserves the build, output, SPA rewrite and COOP/COEP configuration', () => {
    // These settings are load-bearing:
    // `build:web` is the guarded production export, and COOP/COEP are required
    // for SQLite WASM (`crossOriginIsolated`) on the deployed PWA.
    const config = readVercelConfig();
    expect(config.$schema).toBe('https://openapi.vercel.sh/vercel.json');
    expect(config.buildCommand).toBe('npm run build:web');
    expect(config.outputDirectory).toBe('dist');
    expect(config.rewrites).toEqual([{ source: '/(.*)', destination: '/index.html' }]);
    const headers = config.headers?.[0]?.headers ?? [];
    const byKey = new Map(headers.map((entry) => [entry.key, entry.value]));
    expect(byKey.get('Cross-Origin-Embedder-Policy')).toBe('require-corp');
    expect(byKey.get('Cross-Origin-Opener-Policy')).toBe('same-origin');
    expect(config.headers?.[0]?.source).toBe('/(.*)');
  });

  it('scopes deployment disabling to main and the declared bot/campaign branches', () => {
    const enabled = readVercelConfig().git?.deploymentEnabled as Record<string, boolean>;
    expect(Object.keys(enabled).sort()).toEqual([
      'campaign/*',
      'frontend-v3-*',
      'main',
      'snyk-fix-*',
    ]);
    expect(Object.values(enabled).every((value) => value === false)).toBe(true);
  });
});
