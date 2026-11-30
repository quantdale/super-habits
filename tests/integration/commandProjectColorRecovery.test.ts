import { describe, expect, it } from 'vitest';
import { freshDatabase, type TestDatabase } from './helpers/db';
import type { DraftCreateProject } from '@/features/command/types';
import { PROJECT_COLORS } from '@/features/projects/projects.types';

/**
 * An unsupported Project color must be CORRECTABLE in the review, not a dead
 * end.
 *
 * The executor resolves the draft color through `COMMAND_PROJECT_COLOR_HEX` and
 * `normalizeProjectColor` writes the palette default for anything unmapped, so
 * review refuses a word like "navy" as `needs_input`. That refusal used to be
 * terminal: the reviewed draft carries the color error in `missingFields`,
 * `draftFieldStillMissing` had no `color` branch for `create_project` (so a
 * re-review of the CORRECTED draft kept reporting the stale error), and the
 * editor had no color control at all. Confirm stayed disabled forever.
 *
 * A corrected command is a new command: re-reviewing it must clear the color
 * error and commit exactly the color the review previews.
 */

const TODAY = '2026-11-30';

function projectDraft(color: string | null): DraftCreateProject {
  return {
    kind: 'create_project',
    rawText: 'create project Apollo in navy',
    parserKind: 'mock_rules',
    parserVersion: 'v2',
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

describe('create_project color recovery', () => {
  it('clears the color error when the reviewed draft is corrected to a supported color', async () => {
    const db = await freshDatabase();
    try {
      const review = await import('@/features/command/command.review');
      const executor = await import('@/features/command/command.executor');
      const projects = await import('@/features/projects/projects.data');

      // 1. Parse/review an unsupported color: visible, correctable refusal.
      const initial = await review.prepareCommandReview(projectDraft('navy'), {
        now: new Date(`${TODAY}T09:00:00`),
      });
      expect(initial.status).toBe('needs_input');
      expect(initial.missingFields).toContainEqual(expect.objectContaining({ field: 'color' }));
      expect(initial.preview.rows).not.toContainEqual({ label: 'Color', value: 'navy' });

      // 2. The user picks a supported color in the editor. The draft they edit
      //    is the REVIEWED one, so it still carries the stale `missingFields`
      //    entry the review attached to it.
      const edited: DraftCreateProject = {
        ...(initial.draft as DraftCreateProject),
        fields: { ...(initial.draft as DraftCreateProject).fields, color: 'teal' },
      };
      expect(edited.missingFields).toContainEqual(expect.objectContaining({ field: 'color' }));

      const corrected = await review.prepareCommandReview(edited, {
        now: new Date(`${TODAY}T09:00:00`),
      });

      // 3. Re-review clears the stale error -> confirm becomes enabled.
      expect(corrected.status).toBe('ready');
      expect(corrected.missingFields).toEqual([]);
      expect(corrected.preview.rows).toContainEqual({ label: 'Color', value: 'teal' });

      // 4. Confirming commits exactly the previewed color.
      const result = await executor.executeDraftAction(corrected.draft, {
        executionToken: corrected.executionToken,
        resolvedEntityId: corrected.resolvedEntityId,
      });
      expect(result).toMatchObject({ outcome: 'success', kind: 'create_project' });

      const created = (await projects.listProjects()).find((project) => project.name === 'Apollo');
      expect(created?.color).toBe(PROJECT_COLORS[6]);
    } finally {
      await close(db);
    }
  });

  it('still refuses an unsupported color on every review of the same draft', async () => {
    const db = await freshDatabase();
    try {
      const review = await import('@/features/command/command.review');
      const executor = await import('@/features/command/command.executor');
      const projects = await import('@/features/projects/projects.data');

      const first = await review.prepareCommandReview(projectDraft('chartreuse'), {
        now: new Date(`${TODAY}T09:00:00`),
      });
      const second = await review.prepareCommandReview(first.draft, {
        now: new Date(`${TODAY}T09:00:00`),
      });
      expect(second.status).toBe('needs_input');
      expect(second.missingFields).toContainEqual(expect.objectContaining({ field: 'color' }));

      const blocked = await executor.executeDraftAction(second.draft, {
        executionToken: second.executionToken,
      });
      expect(blocked).toMatchObject({ outcome: 'validation_error' });
      expect((await projects.listProjects()).some((project) => project.name === 'Apollo')).toBe(
        false,
      );
    } finally {
      await close(db);
    }
  });
});
