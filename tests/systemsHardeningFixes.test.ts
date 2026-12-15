import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BACKUP_ENTITIES,
  BACKUP_REWARD_ENTITIES,
  type BackupSnapshotEntity,
} from '@/core/backup/backup.types';
import {
  buildPortableBackupFile,
  validatePortableBackupFile,
} from '@/core/portable/portableFormat';
import { SyncEngine, type SyncAdapter } from '@/core/sync/sync.engine';
import { requestChatCompletion } from '@/features/assistant/aiTransport';
import { computeShellRevision, shellRevisionInputs } from '../scripts/pwa-shell-revision.mjs';
import { buildNextMigrationSource } from '../scripts/new-migration.mjs';

const ROOT = process.cwd();

describe('PWA update lifecycle and shell revision inputs (S09, S10)', () => {
  it('public/sw.js does not call skipWaiting() inside the install listener', () => {
    const sw = readFileSync(join(ROOT, 'public/sw.js'), 'utf8');
    const installMatch = sw.match(
      /self\.addEventListener\(\s*'install'[\s\S]*?(?=self\.addEventListener\(\s*'(?:message|activate)')/,
    );
    expect(installMatch).not.toBeNull();
    expect(installMatch![0]).not.toMatch(/skipWaiting\s*\(/);
    // SKIP_WAITING message handler must still call self.skipWaiting()
    expect(sw).toMatch(/SKIP_WAITING[\s\S]{0,120}self\.skipWaiting\s*\(/);
  });

  it('shell revision inputs include media/ so food artwork changes bump CACHE_VERSION', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sh-rev-media-'));
    try {
      mkdirSync(join(dir, 'media'), { recursive: true });
      writeFileSync(join(dir, 'index.html'), '<html></html>');
      writeFileSync(join(dir, 'media', 'food.webp'), 'v1');
      const inputs = shellRevisionInputs(dir);
      expect(inputs).toContain('media/food.webp');
      const rev1 = computeShellRevision(dir);
      writeFileSync(join(dir, 'media', 'food.webp'), 'v2-changed');
      const rev2 = computeShellRevision(dir);
      expect(rev2).not.toBe(rev1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('Portable backup duplicate AI identity validation (S17)', () => {
  function emptyEntities(): Partial<Record<BackupSnapshotEntity, Record<string, unknown>[]>> {
    const out: Partial<Record<BackupSnapshotEntity, Record<string, unknown>[]>> = {};
    for (const entity of BACKUP_ENTITIES) out[entity] = [];
    for (const entity of BACKUP_REWARD_ENTITIES) out[entity] = [];
    return out;
  }

  it('rejects duplicate AI conversation ids and duplicate AI message ids', () => {
    const baseSettings = {
      settingsVersion: 6 as const,
      calorieGoal: null,
      pomodoroSettings: null,
      theme: null,
      workoutPreferences: null,
      notificationPreferences: null,
    };
    const iso = '2026-12-15T10:00:00.000Z';

    const dupConvFile = buildPortableBackupFile({
      exportedAt: iso,
      appVersion: '1.0.0',
      platform: 'web',
      ownerFingerprint: null,
      rowsByEntity: emptyEntities(),
      settings: baseSettings,
      aiConversations: {
        conversations: [
          {
            id: 'aiconv_dup',
            title: 'First',
            created_at: iso,
            updated_at: iso,
            deleted_at: null,
          },
          {
            id: 'aiconv_dup',
            title: 'Second',
            created_at: iso,
            updated_at: iso,
            deleted_at: null,
          },
        ],
        messages: [],
      },
    });
    const convResult = validatePortableBackupFile(dupConvFile);
    expect(convResult.ok).toBe(false);

    const dupMsgFile = buildPortableBackupFile({
      exportedAt: iso,
      appVersion: '1.0.0',
      platform: 'web',
      ownerFingerprint: null,
      rowsByEntity: emptyEntities(),
      settings: baseSettings,
      aiConversations: {
        conversations: [
          {
            id: 'aiconv_1',
            title: 'Chat',
            created_at: iso,
            updated_at: iso,
            deleted_at: null,
          },
        ],
        messages: [
          {
            id: 'aimsg_dup',
            conversation_id: 'aiconv_1',
            role: 'user',
            content: 'Hello',
            card_json: null,
            provider_meta: null,
            created_at: iso,
          },
          {
            id: 'aimsg_dup',
            conversation_id: 'aiconv_1',
            role: 'assistant',
            content: 'Hi',
            card_json: null,
            provider_meta: null,
            created_at: iso,
          },
        ],
      },
    });
    const msgResult = validatePortableBackupFile(dupMsgFile);
    expect(msgResult.ok).toBe(false);
  });
});

describe('SyncEngine revision monotonicity on double-read failure (S20)', () => {
  it('advances revision floor above prior sequential revisions when both outbox reads fail', async () => {
    const adapter: SyncAdapter = {
      push: async () => {},
      pull: async () => [],
    };
    let observedRevision = 0;
    let resolveSaved!: () => void;
    const savedPromise = new Promise<void>((resolve) => {
      resolveSaved = resolve;
    });
    const engine = new SyncEngine(adapter, {
      loadOutbox: async () => {
        throw new Error('SQLITE_BUSY');
      },
      saveOutbox: async () => {},
      upsertOutbox: async (_record, revision) => {
        observedRevision = revision;
        resolveSaved();
      },
      loadStatus: async () => null,
      loadOutboxMaxRevision: async () => {
        throw new Error('SQLITE_BUSY');
      },
      saveStatus: async () => {},
    });

    await expect(engine.hydrate()).rejects.toThrow('SQLITE_BUSY');
    engine.enqueue({
      entity: 'todos',
      id: 'todo_1',
      updatedAt: '2026-12-15T10:00:00.000Z',
      operation: 'create',
    });
    await savedPromise;
    expect(observedRevision).toBeGreaterThan(1_700_000_000_000);
  });
});

describe('Assistant HTTP response size cap (S23)', () => {
  it('rejects responses whose Content-Length exceeds 2 MiB before buffering', async () => {
    const result = await requestChatCompletion({
      profile: {
        baseUrl: 'https://api.example.com/v1',
        modelId: 'gpt-test',
        supportsTools: true,
      },
      apiKey: 'sk-test',
      messages: [{ role: 'user', content: 'hi' }],
      tools: [],
      allowRetry: false,
      fetchImpl: async () =>
        new Response('ok', {
          status: 200,
          headers: {
            'content-type': 'application/json',
            'content-length': String(3 * 1024 * 1024),
          },
        }),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.kind).toBe('invalid_response');
      expect(result.message).toMatch(/maximum allowed size/i);
    }
  });
});

describe('Tooling safety guards (A10, A14)', () => {
  it('new-migration inserts next version stub strictly before headVersion invariant check', () => {
    const clientSource = readFileSync(join(ROOT, 'core/db/client.ts'), 'utf8');
    const { nextSource, target } = buildNextMigrationSource(clientSource);
    const stubIndex = nextSource.indexOf(`if (version < ${target})`);
    const headCheckIndex = nextSource.indexOf('const headVersion = await getAppMetaText');
    expect(stubIndex).toBeGreaterThan(0);
    expect(headCheckIndex).toBeGreaterThan(stubIndex);
  });

  it('simulation/backend/provision.ts never interpolates raw keysOut into failFast', () => {
    const src = readFileSync(join(ROOT, 'simulation/backend/provision.ts'), 'utf8');
    expect(src).not.toMatch(/failFast\([^)]*\$\{keysOut\}/);
  });
});
