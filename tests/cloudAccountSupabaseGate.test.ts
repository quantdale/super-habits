import { afterEach, describe, expect, it, vi } from 'vitest';

// tests/setup.ts replaces '@/lib/supabase' with a stub. This file checks the
// real module, so swap the stub out and stub only its platform dependencies.
vi.unmock('@/lib/supabase');
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));
vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({ auth: {} })),
}));

const URL_VALUE = 'https://example-project.supabase.co';
const KEY_VALUE = 'test-anon-key';

async function loadSupabaseModule(flag: string | undefined) {
  vi.resetModules();
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', URL_VALUE);
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY', KEY_VALUE);
  if (flag === undefined) {
    vi.stubEnv('EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED', undefined);
  } else {
    vi.stubEnv('EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED', flag);
  }
  const supabaseJs = await import('@supabase/supabase-js');
  const createClient = vi.mocked(supabaseJs.createClient);
  createClient.mockClear();
  const mod = await import('@/lib/supabase');
  return { mod, createClient };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('lib/supabase cloud-account gate', () => {
  it('creates no client when the flag is unset, even with Supabase URL and key present', async () => {
    const { mod, createClient } = await loadSupabaseModule(undefined);
    expect(createClient).not.toHaveBeenCalled();
    expect(mod.supabase).toBeNull();
    expect(mod.isRemoteEnabled()).toBe(false);
    expect(mod.isSupabaseConfigured()).toBe(false);
    expect(mod.getSupabaseFunctionUrl('parse-ai-command')).toBeNull();
    expect(mod.getSupabaseAnonKey()).toBeNull();
    await expect(mod.getSupabaseAuthEvidence()).resolves.toEqual({
      sessionUserId: null,
      sessionIsAnonymous: null,
      verifiedUserId: null,
      verifiedIsAnonymous: null,
      verifiedEmail: null,
    });
  });

  it('creates no client when the flag is explicitly off', async () => {
    const { mod, createClient } = await loadSupabaseModule('false');
    expect(createClient).not.toHaveBeenCalled();
    expect(mod.isSupabaseConfigured()).toBe(false);
  });

  it('creates the client when the flag opts in and Supabase is configured', async () => {
    const { mod, createClient } = await loadSupabaseModule('true');
    expect(createClient).toHaveBeenCalledTimes(1);
    expect(createClient.mock.calls[0]?.[0]).toBe(URL_VALUE);
    expect(mod.supabase).not.toBeNull();
    expect(mod.isRemoteEnabled()).toBe(true);
    expect(mod.isSupabaseConfigured()).toBe(true);
    expect(mod.getSupabaseFunctionUrl('parse-ai-command')).toBe(
      `${URL_VALUE}/functions/v1/parse-ai-command`,
    );
  });
});
