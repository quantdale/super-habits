import { describe, expect, it } from 'vitest';
import { freshDatabase, type TestDatabase } from './helpers/db';
import type { DraftCreateProject } from '@/features/command/types';
import { PROJECT_COLORS } from '@/features/projects/projects.types';

/**
 * A reviewed Project COLOR must be the color that is actually committed.
 *
 * The review preview renders the DRAFT value verbatim ("Color: navy"), while the
 * executor maps the draft through `COMMAND_PROJECT_COLOR_HEX`, an explicit
 * name→hex table. Any color word the table does not contain — a remote model
 * answering "navy"/"sky blue"/"chartreuse" rather than one of the canonical
 * tokens — resolved to `undefined`, and `normalizeProjectColor` then wrote the
 * palette DEFAULT (blue). The preview promised one color and the row stored
 * another, silently: exactly the preview/commit divergence the review surface
 * exists to prevent.
 */

function projectDraft(color: string | null): DraftCreateProject {
  return {
    kind: 'create_project',
    rawText: 'create project Apollo in navy',
    parserKind: 'model_proxy',
    parserVersion: 'edge-test',
    confidence: 0.9,
    status: 'ready',
    warnings: [],
    missingFields: [],
    fields: { name: 'Apollo', color, targetDate: null },
  };
}

async function close(db: TestDatabase): Promise<void> {
  await db.closeAsync();
}

describe('create_project color preview matches the committed row', () => {
  it('refuses an unsupported color word at review instead of silently writing blue', async () => {
    const db = await freshDatabase();
    try {
      const review = await import('@/features/command/command.review');
      const executor = await import('@/features/command/command.executor');
      const projects = await import('@/features/projects/projects.data');

      const prepared = await review.prepareCommandReview(projectDraft('navy'), { now: new Date() });
      // "navy" is not a committable color, so the review must not promise it.
      expect(prepared.preview.rows).not.toContainEqual({ label: 'Color', value: 'navy' });
      expect(prepared.status).toBe('needs_input');
      expect(prepared.missingFields).toContainEqual(expect.objectContaining({ field: 'color' }));

      // And an unready review never reaches the writer, so no row can pick up
      // an unrequested color.
      const blocked = await executor.executeDraftAction(prepared.draft, {
        executionToken: prepared.executionToken,
      });
      expect(blocked).toMatchObject({ outcome: 'validation_error' });
      expect((await projects.listProjects()).some((project) => project.name === 'Apollo')).toBe(
        false,
      );
    } finally {
      await close(db);
    }
  });

  it('commits exactly the canonical color the review previews', async () => {
    const db = await freshDatabase();
    try {
      const review = await import('@/features/command/command.review');
      const executor = await import('@/features/command/command.executor');
      const projects = await import('@/features/projects/projects.data');

      const prepared = await review.prepareCommandReview(projectDraft('teal'), { now: new Date() });
      expect(prepared.status).toBe('ready');
      expect(prepared.preview.rows).toContainEqual({ label: 'Color', value: 'teal' });

      const result = await executor.executeDraftAction(prepared.draft, {
        executionToken: prepared.executionToken,
      });
      expect(result).toMatchObject({ outcome: 'success', kind: 'create_project' });

      const created = (await projects.listProjects()).find((project) => project.name === 'Apollo');
      const tealHex = PROJECT_COLORS[6];
      expect(created?.color).toBe(tealHex);
    } finally {
      await close(db);
    }
  });

  it('keeps the default preview and the default row in agreement', async () => {
    const db = await freshDatabase();
    try {
      const review = await import('@/features/command/command.review');
      const executor = await import('@/features/command/command.executor');
      const projects = await import('@/features/projects/projects.data');

      const prepared = await review.prepareCommandReview(projectDraft(null), { now: new Date() });
      expect(prepared.status).toBe('ready');
      expect(prepared.preview.rows).toContainEqual({ label: 'Color', value: 'Default' });

      const result = await executor.executeDraftAction(prepared.draft, {
        executionToken: prepared.executionToken,
      });
      expect(result).toMatchObject({ outcome: 'success' });

      const created = (await projects.listProjects()).find((project) => project.name === 'Apollo');
      expect(created?.color).toBe(PROJECT_COLORS[0]);
    } finally {
      await close(db);
    }
  });
});
