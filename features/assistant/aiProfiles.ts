import { createId } from '@/lib/id';
import { nowIso } from '@/lib/time';
import { readAssistantProfilesMeta, writeAssistantProfilesMeta } from './assistantHistory.data';

/**
 * BYOM (Bring Your Own Model) AI provider profile & credential store (M4).
 *
 * Security & storage invariants (Owner Decision 2 & Gate A Observation #3):
 * - Off by default: when no active profile exists, zero network requests occur.
 * - Non-secret profile metadata lives ONLY in local SQLite `app_meta` under
 *   `assistant.profiles.v1` and is NEVER included in portable or cloud backups.
 * - API keys are NEVER written to SQLite, `app_meta`, portable exports, cloud
 *   backups, logs, conversation history, or committed files.
 * - Default credential mode (`rememberKeyOnBrowser: false`): `sessionStorage`
 *   (persists across same-tab reloads while the tab remains open; clears
 *   automatically when the tab/window closes or when Clear Key is tapped).
 *   Distinct from in-memory-only storage (which clears on reload; used only as
 *   a non-web/SSR fallback when `sessionStorage` is unavailable).
 * - Optional per-profile `"Remember API key on this browser"` opt-in
 *   (`rememberKeyOnBrowser: true`, default OFF): `localStorage` under a
 *   dedicated local-only key, paired with an honest non-vault disclosure and
 *   one-tap Clear Key.
 */

export const BROWSER_CREDENTIAL_DISCLOSURE =
  'Session-only (default) stores your API key in browser sessionStorage so it survives reloads in this tab and clears when you close the tab. Turning on "Remember API key on this browser" stores it in localStorage so it stays after closing the browser. Browser storage is not an encrypted native keychain and can be read by scripts on this origin or someone with access to this browser profile. API keys are never written to SQLite or included in backups.';

export type AiProviderProfile = {
  id: string;
  name: string;
  /** Strictly validated https:// base URL (trailing slash stripped), e.g. https://api.openai.com/v1 */
  baseUrl: string;
  modelId: string;
  /** Opt-in browser localStorage persistence; default false (sessionStorage). */
  rememberKeyOnBrowser: boolean;
  supportsTools: boolean;
  supportsModelList: boolean;
  updatedAt: string;
};

export type AiProfilesStore = {
  activeProfileId: string | null;
  profiles: AiProviderProfile[];
};

const EMPTY_STORE: AiProfilesStore = {
  activeProfileId: null,
  profiles: [],
};

const SESSION_KEY_PREFIX = 'superhabits.ai.sessionKey.';
const BROWSER_KEY_PREFIX = 'superhabits.ai.browserKey.';

/** Non-web / SSR fallback when Web Storage is unavailable. */
const memoryFallbackKeys = new Map<string, string>();

function getWebStorage(kind: 'session' | 'local'): Storage | null {
  if (typeof globalThis === 'undefined') return null;
  try {
    const candidate = kind === 'session' ? globalThis.sessionStorage : globalThis.localStorage;
    if (
      candidate &&
      typeof candidate.getItem === 'function' &&
      typeof candidate.setItem === 'function' &&
      typeof candidate.removeItem === 'function'
    ) {
      return candidate;
    }
    return null;
  } catch {
    return null;
  }
}

export function normalizeProviderBaseUrl(
  rawUrl: string,
  options?: { allowLoopbackForTest?: boolean },
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter a provider base URL starting with https://.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: 'Base URL must be a valid URL (for example https://api.openai.com/v1).',
    };
  }
  const isLoopback =
    parsed.protocol === 'http:' &&
    (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost');
  if (parsed.protocol !== 'https:' && !(options?.allowLoopbackForTest && isLoopback)) {
    return {
      ok: false,
      error: 'Provider base URL must use HTTPS (https://). Non-HTTPS endpoints are blocked.',
    };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Do not embed credentials inside the base URL.' };
  }
  const normalized = `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
  return { ok: true, url: normalized };
}

export type AiCredentialStorageMode = 'session' | 'browser' | 'memory' | 'none';

function safeGetStorageItem(storage: Storage | null, key: string): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

export function getApiKey(profileId: string): string | null {
  const local = getWebStorage('local');
  const fromLocal = safeGetStorageItem(local, `${BROWSER_KEY_PREFIX}${profileId}`);
  if (fromLocal && fromLocal.trim().length > 0) return fromLocal;

  const session = getWebStorage('session');
  const fromSession = safeGetStorageItem(session, `${SESSION_KEY_PREFIX}${profileId}`);
  if (fromSession && fromSession.trim().length > 0) return fromSession;

  const fromMem = memoryFallbackKeys.get(profileId) ?? null;
  return fromMem && fromMem.trim().length > 0 ? fromMem : null;
}

export function getApiKeyStorageMode(profileId: string): AiCredentialStorageMode {
  const local = getWebStorage('local');
  if (safeGetStorageItem(local, `${BROWSER_KEY_PREFIX}${profileId}`)) return 'browser';
  const session = getWebStorage('session');
  if (safeGetStorageItem(session, `${SESSION_KEY_PREFIX}${profileId}`)) return 'session';
  if (memoryFallbackKeys.has(profileId)) return 'memory';
  return 'none';
}

export function setApiKey(
  profileId: string,
  rawKey: string,
  rememberOnBrowser: boolean,
): AiCredentialStorageMode {
  const trimmed = rawKey.trim();
  clearApiKey(profileId);
  if (!trimmed) return 'none';

  const local = getWebStorage('local');
  const session = getWebStorage('session');

  if (rememberOnBrowser && local) {
    try {
      local.setItem(`${BROWSER_KEY_PREFIX}${profileId}`, trimmed);
      return 'browser';
    } catch {
      // Fall back to sessionStorage or memoryFallbackKeys on SecurityError / QuotaExceededError.
    }
  }
  if (session) {
    try {
      session.setItem(`${SESSION_KEY_PREFIX}${profileId}`, trimmed);
      return 'session';
    } catch {
      // Fall back to memoryFallbackKeys on SecurityError / QuotaExceededError.
    }
  }
  memoryFallbackKeys.set(profileId, trimmed);
  return 'memory';
}

export function migrateApiKeyStorageMode(profileId: string, rememberOnBrowser: boolean): void {
  const current = getApiKey(profileId);
  if (!current) {
    clearApiKey(profileId);
    return;
  }
  setApiKey(profileId, current, rememberOnBrowser);
}

export function clearApiKey(profileId: string): void {
  const local = getWebStorage('local');
  const session = getWebStorage('session');
  try {
    local?.removeItem(`${BROWSER_KEY_PREFIX}${profileId}`);
  } catch {
    // ignore storage access errors
  }
  try {
    session?.removeItem(`${SESSION_KEY_PREFIX}${profileId}`);
  } catch {
    // ignore storage access errors
  }
  memoryFallbackKeys.delete(profileId);
}

export function hasApiKey(profileId: string): boolean {
  return getApiKey(profileId) !== null;
}

export function getMaskedKeyStatus(profileId: string): string {
  const mode = getApiKeyStorageMode(profileId);
  if (mode === 'browser') return 'Remembered on this browser';
  if (mode === 'session') return 'Configured (session only)';
  if (mode === 'memory') return 'Configured (in memory)';
  return 'Not set';
}

/**
 * Collects currently stored API key values strictly in-memory so the portable
 * backup credential-exclusion guard can verify zero credential leakage before
 * producing any export file. Never log or serialize the returned array.
 */
export function collectKnownSecretValuesForLeakCheck(): string[] {
  const secrets = new Set<string>();
  for (const value of memoryFallbackKeys.values()) {
    if (value.trim().length >= 8) secrets.add(value.trim());
  }
  for (const [kind, prefix] of [
    ['session', SESSION_KEY_PREFIX],
    ['local', BROWSER_KEY_PREFIX],
  ] as const) {
    const storage = getWebStorage(kind);
    if (!storage) continue;
    try {
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (key && key.startsWith(prefix)) {
          const val = storage.getItem(key)?.trim();
          if (val && val.length >= 8) secrets.add(val);
        }
      }
    } catch {
      // ignore
    }
  }
  return [...secrets];
}

function sanitizeProfile(raw: unknown): AiProviderProfile | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (
    typeof r.id !== 'string' ||
    typeof r.name !== 'string' ||
    typeof r.baseUrl !== 'string' ||
    typeof r.modelId !== 'string'
  ) {
    return null;
  }
  return {
    id: r.id,
    name: r.name,
    baseUrl: r.baseUrl,
    modelId: r.modelId,
    rememberKeyOnBrowser: r.rememberKeyOnBrowser === true,
    supportsTools: r.supportsTools !== false,
    supportsModelList: r.supportsModelList !== false,
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : nowIso(),
  };
}

export async function loadAiProfilesStore(): Promise<AiProfilesStore> {
  const raw = await readAssistantProfilesMeta();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...EMPTY_STORE, profiles: [] };
  }
  const obj = raw as Record<string, unknown>;
  const profiles = Array.isArray(obj.profiles)
    ? obj.profiles.map(sanitizeProfile).filter((p): p is AiProviderProfile => p !== null)
    : [];
  const activeProfileId =
    typeof obj.activeProfileId === 'string' && profiles.some((p) => p.id === obj.activeProfileId)
      ? obj.activeProfileId
      : null;
  return { activeProfileId, profiles };
}

async function persistAiProfilesStore(store: AiProfilesStore): Promise<void> {
  // Defensive strip: ensure no accidental secret field ever reaches SQLite app_meta.
  const sanitized: AiProfilesStore = {
    activeProfileId: store.activeProfileId,
    profiles: store.profiles.map((p) => ({
      id: p.id,
      name: p.name.trim(),
      baseUrl: p.baseUrl,
      modelId: p.modelId.trim(),
      rememberKeyOnBrowser: Boolean(p.rememberKeyOnBrowser),
      supportsTools: Boolean(p.supportsTools),
      supportsModelList: Boolean(p.supportsModelList),
      updatedAt: p.updatedAt,
    })),
  };
  await writeAssistantProfilesMeta(sanitized);
}

export type UpsertAiProfileInput = {
  id?: string;
  name: string;
  baseUrl: string;
  modelId: string;
  rememberKeyOnBrowser?: boolean;
  supportsTools?: boolean;
  supportsModelList?: boolean;
  apiKey?: string;
  setActive?: boolean;
  allowLoopbackForTest?: boolean;
};

export async function upsertAiProfile(
  input: UpsertAiProfileInput,
): Promise<
  { ok: true; profile: AiProviderProfile; store: AiProfilesStore } | { ok: false; error: string }
> {
  const name = input.name.trim();
  if (!name) return { ok: false, error: 'Profile name is required.' };

  const urlResult = normalizeProviderBaseUrl(input.baseUrl, {
    allowLoopbackForTest: input.allowLoopbackForTest,
  });
  if (!urlResult.ok) return urlResult;

  const modelId = input.modelId.trim();
  if (!modelId) return { ok: false, error: 'Model ID is required.' };

  const store = await loadAiProfilesStore();
  const id = input.id ?? createId('aiprof');
  const existing = store.profiles.find((p) => p.id === id);
  const rememberKeyOnBrowser =
    input.rememberKeyOnBrowser ?? existing?.rememberKeyOnBrowser ?? false;

  const profile: AiProviderProfile = {
    id,
    name,
    baseUrl: urlResult.url,
    modelId,
    rememberKeyOnBrowser,
    supportsTools: input.supportsTools ?? existing?.supportsTools ?? true,
    supportsModelList: input.supportsModelList ?? existing?.supportsModelList ?? true,
    updatedAt: nowIso(),
  };

  const nextProfiles = existing
    ? store.profiles.map((p) => (p.id === id ? profile : p))
    : [...store.profiles, profile];

  const nextActiveId =
    input.setActive === true
      ? id
      : (store.activeProfileId ?? (nextProfiles.length === 1 ? id : null));

  const nextStore: AiProfilesStore = {
    activeProfileId: nextActiveId,
    profiles: nextProfiles,
  };

  await persistAiProfilesStore(nextStore);

  if (typeof input.apiKey === 'string' && input.apiKey.trim().length > 0) {
    setApiKey(id, input.apiKey, rememberKeyOnBrowser);
  } else if (existing && existing.rememberKeyOnBrowser !== rememberKeyOnBrowser) {
    migrateApiKeyStorageMode(id, rememberKeyOnBrowser);
  }

  return { ok: true, profile, store: nextStore };
}

export async function setActiveAiProfile(profileId: string | null): Promise<AiProfilesStore> {
  const store = await loadAiProfilesStore();
  const nextActive = profileId && store.profiles.some((p) => p.id === profileId) ? profileId : null;
  const nextStore: AiProfilesStore = { ...store, activeProfileId: nextActive };
  await persistAiProfilesStore(nextStore);
  return nextStore;
}

export async function deleteAiProfile(profileId: string): Promise<AiProfilesStore> {
  clearApiKey(profileId);
  const store = await loadAiProfilesStore();
  const nextProfiles = store.profiles.filter((p) => p.id !== profileId);
  const nextActive =
    store.activeProfileId === profileId ? (nextProfiles[0]?.id ?? null) : store.activeProfileId;
  const nextStore: AiProfilesStore = {
    activeProfileId: nextActive,
    profiles: nextProfiles,
  };
  await persistAiProfilesStore(nextStore);
  return nextStore;
}

export async function getActiveAiProfile(): Promise<AiProviderProfile | null> {
  const store = await loadAiProfilesStore();
  if (!store.activeProfileId) return null;
  return store.profiles.find((p) => p.id === store.activeProfileId) ?? null;
}

const profileListeners = new Set<() => void>();

export function subscribeAiProfilesChanged(listener: () => void): () => void {
  profileListeners.add(listener);
  return () => {
    profileListeners.delete(listener);
  };
}

export function emitAiProfilesChanged(): void {
  for (const listener of profileListeners) {
    try {
      listener();
    } catch {
      // keep notifying other listeners
    }
  }
}
