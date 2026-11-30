import { describe, expect, it } from 'vitest';
import {
  getInlineRequiredMissingFields,
  isFieldStillMissing,
  updateV2DraftField,
} from '@/features/command/commandDraftEditor';
import type { DraftCreateProject } from '@/features/command/types';

/**
 * `create_project` color recovery in the Command Center editor.
 *
 * The review refuses a color the writer cannot map ("navy"), but the refusal
 * used to be terminal:
 *
 * - `getInlineRequiredMissingFields` had no `color` branch, so confirm's
 *   `canConfirm` ignored the refusal;
 * - `isFieldStillMissing` did not recognize `color`, so CommandScreen's
 *   `visibleMissingFields` filter DROPPED the review's guidance — confirm was
 *   disabled with nothing on screen explaining why;
 * - `updateV2DraftField` had no `color` case, so no edit could ever clear it.
 *
 * Together: unsupported color -> invisible dead end. These pin the corrected
 * lifecycle on the pure functions that now back the screen.
 */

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

describe('create_project color field lifecycle', () => {
  it('blocks confirm with visible color guidance while the color is unsupported', () => {
    const draft = projectDraft('navy');
    const missing = getInlineRequiredMissingFields(draft);
    expect(missing).toContainEqual(expect.objectContaining({ field: 'color' }));
    expect(missing.find((entry) => entry.field === 'color')?.message).toMatch(
      /Choose a supported Project color/,
    );
    // The guidance is not a stale reviewed field: it is still missing.
    expect(isFieldStillMissing(draft, 'color')).toBe(true);
  });

  it('lets the editor pick a supported color and clears the guidance', () => {
    const draft = projectDraft('navy');
    const corrected = updateV2DraftField(draft, 'color', 'teal');
    expect(corrected.kind).toBe('create_project');
    if (corrected.kind !== 'create_project') throw new Error('kind changed');
    expect(corrected.fields.color).toBe('teal');

    // Correcting the color removes the blocker and the stale reviewed field.
    expect(getInlineRequiredMissingFields(corrected)).toEqual([]);
    expect(isFieldStillMissing(corrected, 'color')).toBe(false);
  });

  it('normalizes a picked/typed color so the preview and the write agree', () => {
    const corrected = updateV2DraftField(projectDraft('navy'), 'color', '  TEAL  ');
    if (corrected.kind !== 'create_project') throw new Error('kind changed');
    expect(corrected.fields.color).toBe('teal');

    // A cleared field means "use the writer's default", which is honest.
    const cleared = updateV2DraftField(projectDraft('navy'), 'color', '   ');
    if (cleared.kind !== 'create_project') throw new Error('kind changed');
    expect(cleared.fields.color).toBeNull();
    expect(getInlineRequiredMissingFields(cleared)).toEqual([]);
    expect(isFieldStillMissing(cleared, 'color')).toBe(false);
  });

  it('keeps the other required project fields independent of the color gate', () => {
    const unnamed = { ...projectDraft(null), fields: { ...projectDraft(null).fields, name: '' } };
    expect(getInlineRequiredMissingFields(unnamed)).toContainEqual(
      expect.objectContaining({ field: 'name' }),
    );
    expect(isFieldStillMissing(unnamed, 'color')).toBe(false);
  });

  it('does not invent a color requirement for kinds without one', () => {
    const todo = {
      kind: 'create_todo' as const,
      rawText: 'add a todo to stretch',
      parserKind: 'mock_rules' as const,
      parserVersion: 'v2',
      confidence: 0.9,
      status: 'ready' as const,
      warnings: [],
      missingFields: [],
      fields: {
        title: 'stretch',
        notes: null,
        dueDate: null,
        priority: 'normal' as const,
        recurrence: null,
      },
    };
    expect(isFieldStillMissing(todo, 'color')).toBe(false);
    expect(getInlineRequiredMissingFields(todo)).toEqual([]);
  });
});
