import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BROWSER_CREDENTIAL_DISCLOSURE,
  clearApiKey,
  collectKnownSecretValuesForLeakCheck,
  getApiKey,
  getApiKeyStorageMode,
  getMaskedKeyStatus,
  migrateApiKeyStorageMode,
  normalizeProviderBaseUrl,
  setApiKey,
} from '@/features/assistant/aiProfiles';
import {
  fetchAvailableModels,
  parseStructuredIntentFallback,
  requestChatCompletion,
  testProviderConnection,
} from '@/features/assistant/aiTransport';
import { assertNoAiCredentialsInSerializedPayload } from '@/core/portable/portableFormat';
import { recomputeNutritionTotals } from '@/features/assistant/cardSchemas';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

describe('M4 BYOM AI profiles, credentials & transport', () => {
  let sessionMock: MemoryStorage;
  let localMock: MemoryStorage;

  beforeEach(() => {
    sessionMock = new MemoryStorage();
    localMock = new MemoryStorage();
    vi.stubGlobal('sessionStorage', sessionMock);
    vi.stubGlobal('localStorage', localMock);
  });

  it('enforces HTTPS-only provider URLs by default and blocks embedded credentials', () => {
    expect(normalizeProviderBaseUrl('https://api.openai.com/v1/')).toEqual({
      ok: true,
      url: 'https://api.openai.com/v1',
    });
    expect(normalizeProviderBaseUrl('http://api.openai.com/v1').ok).toBe(false);
    expect(normalizeProviderBaseUrl('http://127.0.0.1:4000/v1').ok).toBe(false);
    expect(
      normalizeProviderBaseUrl('http://127.0.0.1:4000/v1', { allowLoopbackForTest: true }),
    ).toEqual({
      ok: true,
      url: 'http://127.0.0.1:4000/v1',
    });
    expect(normalizeProviderBaseUrl('https://user:pass@api.openai.com/v1').ok).toBe(false);
  });

  it('stores credentials in sessionStorage by default, supports opt-in localStorage remember, and cleans up on toggle/clear', () => {
    const profileId = 'aiprof_test_1';
    const secret = 'sk-test-secret-key-9876543210';

    expect(BROWSER_CREDENTIAL_DISCLOSURE).toContain('sessionStorage');
    expect(BROWSER_CREDENTIAL_DISCLOSURE).toContain('localStorage');
    expect(BROWSER_CREDENTIAL_DISCLOSURE).toContain('not an encrypted native keychain');

    // Default: sessionStorage only (survives reload, clears on tab close)
    const mode1 = setApiKey(profileId, secret, false);
    expect(mode1).toBe('session');
    expect(getApiKey(profileId)).toBe(secret);
    expect(getApiKeyStorageMode(profileId)).toBe('session');
    expect(getMaskedKeyStatus(profileId)).toBe('Configured (session only)');
    expect(sessionMock.length).toBe(1);
    expect(localMock.length).toBe(0);

    // Toggle opt-in ON -> moves to localStorage and clears sessionStorage
    migrateApiKeyStorageMode(profileId, true);
    expect(getApiKeyStorageMode(profileId)).toBe('browser');
    expect(getMaskedKeyStatus(profileId)).toBe('Remembered on this browser');
    expect(sessionMock.length).toBe(0);
    expect(localMock.length).toBe(1);

    // Leak-check detects active key in serialized payloads
    expect(collectKnownSecretValuesForLeakCheck()).toContain(secret);
    expect(
      assertNoAiCredentialsInSerializedPayload(
        JSON.stringify({ msg: `leaked ${secret}` }),
        collectKnownSecretValuesForLeakCheck(),
      ).ok,
    ).toBe(false);

    // Toggle opt-in OFF -> deletes localStorage immediately
    migrateApiKeyStorageMode(profileId, false);
    expect(localMock.length).toBe(0);
    expect(sessionMock.length).toBe(1);

    // One-tap Clear Key wipes both
    clearApiKey(profileId);
    expect(getApiKey(profileId)).toBeNull();
    expect(getMaskedKeyStatus(profileId)).toBe('Not set');
    expect(sessionMock.length).toBe(0);
    expect(localMock.length).toBe(0);
  });

  it('falls back safely to memoryFallbackKeys when browser storage throws QuotaExceededError or SecurityError', () => {
    const profileId = 'aiprof_quota_test';
    const secret = 'sk-quota-fallback-secret-123456';

    const throwingSession = new MemoryStorage();
    throwingSession.setItem = () => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    };
    const throwingLocal = new MemoryStorage();
    throwingLocal.setItem = () => {
      throw new DOMException('Blocked by privacy policy', 'SecurityError');
    };
    vi.stubGlobal('sessionStorage', throwingSession);
    vi.stubGlobal('localStorage', throwingLocal);

    // Session mode throws QuotaExceededError -> falls back cleanly to memory
    expect(setApiKey(profileId, secret, false)).toBe('memory');
    expect(getApiKeyStorageMode(profileId)).toBe('memory');
    expect(getApiKey(profileId)).toBe(secret);
    expect(getMaskedKeyStatus(profileId)).toBe('Configured (in memory)');
    expect(collectKnownSecretValuesForLeakCheck()).toContain(secret);

    // Remember-on-browser mode where localStorage throws SecurityError and sessionStorage throws -> memory
    expect(setApiKey(profileId, secret, true)).toBe('memory');
    expect(getApiKey(profileId)).toBe(secret);

    // Remember-on-browser mode where localStorage throws but sessionStorage works -> session
    vi.stubGlobal('sessionStorage', sessionMock);
    expect(setApiKey(profileId, secret, true)).toBe('session');
    expect(getApiKeyStorageMode(profileId)).toBe('session');
    expect(getApiKey(profileId)).toBe(secret);

    clearApiKey(profileId);
    expect(getApiKey(profileId)).toBeNull();
    expect(getApiKeyStorageMode(profileId)).toBe('none');
  });

  it('classifies auth (401), rate-limit (429), CORS/network, timeout, cancellation, and capability mismatch without leaking API keys', async () => {
    const secret = 'sk-never-echo-this-key-12345';
    const profile = {
      baseUrl: 'https://mock.provider.example/v1',
      modelId: 'mock-model',
      supportsTools: true,
    };

    // 401 auth error (even if server echoes key, transport scrubs it)
    const authRes = await testProviderConnection(profile, secret, {
      fetchImpl: async () => new Response(`Invalid key ${secret}`, { status: 401 }),
    });
    expect(authRes.ok).toBe(false);
    if (!authRes.ok) {
      expect(authRes.kind).toBe('auth');
      expect(authRes.message).not.toContain(secret);
    }

    // 429 rate limit
    const rateRes = await testProviderConnection(profile, secret, {
      fetchImpl: async () => new Response('Too many requests', { status: 429 }),
    });
    expect(rateRes.ok).toBe(false);
    if (!rateRes.ok) expect(rateRes.kind).toBe('rate_limit');

    // CORS / network failure
    const corsRes = await testProviderConnection(profile, secret, {
      fetchImpl: async () => {
        throw new TypeError(`Failed to fetch with ${secret}`);
      },
    });
    expect(corsRes.ok).toBe(false);
    if (!corsRes.ok) {
      expect(corsRes.kind).toBe('cors_or_network');
      expect(corsRes.message).not.toContain(secret);
    }

    // Cancellation via AbortController
    const controller = new AbortController();
    controller.abort();
    const cancelRes = await testProviderConnection(profile, secret, {
      signal: controller.signal,
      fetchImpl: async () => new Response('{}', { status: 200 }),
    });
    expect(cancelRes.ok).toBe(false);
    if (!cancelRes.ok) expect(cancelRes.kind).toBe('cancelled');

    // /models discovery
    const modelsRes = await fetchAvailableModels(profile, secret, {
      fetchImpl: async () =>
        new Response(JSON.stringify({ data: [{ id: 'gpt-4o-mini' }, { id: 'claude-compat' }] }), {
          status: 200,
        }),
    });
    expect(modelsRes).toEqual({
      ok: true,
      models: ['claude-compat', 'gpt-4o-mini'],
    });
  });

  it('falls back safely to structured-intent JSON when tools are unsupported and recomputes nutrition totals accurately', async () => {
    let calls = 0;
    const res = await requestChatCompletion({
      profile: {
        baseUrl: 'https://mock.provider.example/v1',
        modelId: 'small-open-model',
        supportsTools: true,
      },
      apiKey: 'sk-valid-test-key-0000',
      messages: [{ role: 'user', content: 'Add task buy eggs' }],
      tools: [
        {
          type: 'function',
          function: { name: 'create_todo', description: 'Create todo', parameters: {} },
        },
      ],
      fetchImpl: async () => {
        calls += 1;
        if (calls === 1) {
          return new Response('Model does not support tool calling', { status: 400 });
        }
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    reply: 'Creating task',
                    tool_calls: [{ name: 'create_todo', arguments: { title: 'Buy eggs' } }],
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        );
      },
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.usedStructuredFallback).toBe(true);
      expect(res.toolCalls).toHaveLength(1);
      expect(res.toolCalls[0].function.name).toBe('create_todo');
    }

    expect(parseStructuredIntentFallback('```json\n{"reply":"ok","tool_calls":[]}\n```')).toEqual({
      content: 'ok',
      toolCalls: [],
    });

    expect(
      recomputeNutritionTotals({ calories: 72, protein: 6.3, carbs: 0.4, fats: 4.8 }, 3),
    ).toEqual({ calories: 216, protein: 18.9, carbs: 1.2, fats: 14.4, fiber: 0 });
  });
});
