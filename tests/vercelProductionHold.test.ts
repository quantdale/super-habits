import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Vercel Git deployment rules.
 *
 * Owner-authorized continuous production policy (2026-12-15):
 * Super Habits is under active development and `https://super-habits.vercel.app`
 * serves as the owner's personal live testing environment. Pushes to `main`
 * automatically deploy to Vercel production (`git.deploymentEnabled.main: true`),
 * while bot-fix and campaign namespaces stay explicitly disabled so they never
 * waste build minutes or create unsolicited deployments.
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
  it('enables automatic production deployment on main while keeping per-branch rules', () => {
    const config = readVercelConfig();
    expect(config.git).toBeDefined();
    const enabled = config.git?.deploymentEnabled;
    expect(typeof enabled).toBe('object');
    expect(enabled).not.toBe(false);
    expect(enabled).toHaveProperty('main', true);
  });

  it('disables Git-triggered deployments for bot and campaign branches', () => {
    // Bot-fix and campaign/frontend-v3 namespaces are never reviewed through
    // PR previews and must not consume build minutes or create deployments.
    const enabled = readVercelConfig().git?.deploymentEnabled as Record<string, boolean>;
    expect(enabled['snyk-fix-*']).toBe(false);
    expect(enabled['campaign/*']).toBe(false);
    expect(enabled['frontend-v3-*']).toBe(false);
  });

  it('contains no true rule other than main that could re-enable a disabled namespace', () => {
    const enabled = readVercelConfig().git?.deploymentEnabled;
    expect(typeof enabled).toBe('object');
    const rules = enabled as Record<string, boolean>;
    // A wildcard or extra `true` rule matching a disabled namespace would
    // re-enable it in Vercel precedence; only explicit `main` may be `true`.
    const trueRules = Object.entries(rules)
      .filter(([, value]) => value === true)
      .map(([pattern]) => pattern);
    expect(trueRules).toEqual(['main']);
  });

  it('preserves the build, output, SPA rewrite, COOP/COEP, and PWA no-cache headers', () => {
    // These settings are load-bearing:
    // `build:web` is the guarded production export (injects content-derived SW revision),
    // COOP/COEP are required for SQLite WASM (`crossOriginIsolated`), and `/sw.js`
    // must never be cached so installed PWAs receive updates automatically.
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

    const pwaHeaders = config.headers?.[1]?.headers ?? [];
    const pwaByKey = new Map(pwaHeaders.map((entry) => [entry.key, entry.value]));
    expect(pwaByKey.get('Cache-Control')).toBe('no-cache, no-store, must-revalidate');
  });

  it('scopes deployment rules exclusively to main (true) and declared bot/campaign branches (false)', () => {
    const enabled = readVercelConfig().git?.deploymentEnabled as Record<string, boolean>;
    expect(Object.keys(enabled).sort()).toEqual([
      'campaign/*',
      'frontend-v3-*',
      'main',
      'snyk-fix-*',
    ]);
    expect(enabled.main).toBe(true);
    expect(enabled['campaign/*']).toBe(false);
    expect(enabled['frontend-v3-*']).toBe(false);
    expect(enabled['snyk-fix-*']).toBe(false);
  });
});
