import { afterEach, describe, expect, it, vi } from 'vitest';

type Listener = (event: { preventDefault: () => void; returnValue?: unknown }) => void;

function installFakeWindow() {
  const listeners = new Map<string, Set<Listener>>();
  const fakeWindow = {
    addEventListener: vi.fn((type: string, listener: Listener) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(listener);
    }),
    removeEventListener: vi.fn((type: string, listener: Listener) => {
      listeners.get(type)?.delete(listener);
    }),
  };
  vi.stubGlobal('window', fakeWindow);
  /** Dispatch a beforeunload; returns whether any listener blocked it. */
  const unload = () => {
    let prevented = false;
    const event = {
      preventDefault: () => {
        prevented = true;
      },
      returnValue: undefined as unknown,
    };
    for (const listener of listeners.get('beforeunload') ?? []) listener(event);
    return prevented;
  };
  const listenerCount = () => listeners.get('beforeunload')?.size ?? 0;
  return { unload, listenerCount };
}

async function loadModule() {
  vi.resetModules();
  return import('@/core/ui/unsavedDrafts');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('unsaved draft signal', () => {
  it('guards unload only while a draft is registered', async () => {
    const fake = installFakeWindow();
    const drafts = await loadModule();
    expect(drafts.hasUnsavedDrafts()).toBe(false);
    expect(fake.unload()).toBe(false);

    const release = drafts.registerUnsavedDraft();
    expect(drafts.hasUnsavedDrafts()).toBe(true);
    expect(fake.unload()).toBe(true);

    release();
    expect(drafts.hasUnsavedDrafts()).toBe(false);
    expect(fake.unload()).toBe(false);
    expect(fake.listenerCount()).toBe(0);
  });

  it('keeps one listener for several drafts and stays guarded until all release', async () => {
    const fake = installFakeWindow();
    const drafts = await loadModule();
    const releaseA = drafts.registerUnsavedDraft();
    const releaseB = drafts.registerUnsavedDraft();
    expect(fake.listenerCount()).toBe(1);
    releaseA();
    expect(fake.unload()).toBe(true);
    releaseB();
    expect(fake.unload()).toBe(false);
  });

  it('lets a confirmed app-initiated reload through without a second prompt', async () => {
    const fake = installFakeWindow();
    const drafts = await loadModule();
    drafts.registerUnsavedDraft();
    expect(fake.unload()).toBe(true);
    drafts.allowUnloadWithUnsavedDrafts();
    expect(fake.unload()).toBe(false);
    expect(drafts.hasUnsavedDrafts()).toBe(true);
  });

  it('bumps the draft revision for every new dirty registration', async () => {
    installFakeWindow();
    const drafts = await loadModule();
    const before = drafts.getUnsavedDraftRevision();
    const releaseFirst = drafts.registerUnsavedDraft();
    const confirmed = drafts.getUnsavedDraftRevision();
    expect(confirmed).not.toBe(before);
    // Content changed after a confirmation: the hook re-registers.
    releaseFirst();
    drafts.registerUnsavedDraft();
    expect(drafts.getUnsavedDraftRevision()).not.toBe(confirmed);
  });

  it('works without a DOM window (native): registry only', async () => {
    vi.stubGlobal('window', undefined);
    const drafts = await loadModule();
    const release = drafts.registerUnsavedDraft();
    expect(drafts.hasUnsavedDrafts()).toBe(true);
    release();
    expect(drafts.hasUnsavedDrafts()).toBe(false);
  });
});
