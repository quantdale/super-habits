import type { DraftMissingField } from './types';
import {
  COMMAND_PROJECT_COLOR_HEX,
  COMMAND_PROJECT_COLOR_WORDS,
  committableColorLabels,
  resolveCommandProjectColorHex,
} from './command.v2.domain';

/**
 * The `create_project` color gate, shared by EVERY surface that has to agree on
 * it: the review's missing-field lifecycle, the editor's field control, the
 * on-screen "needs input" list, and the executor.
 *
 * Why one module: the executor resolves a draft color through
 * `COMMAND_PROJECT_COLOR_HEX` and `normalizeProjectColor` writes the palette
 * DEFAULT for anything it cannot map. Review refuses an unmappable word, but a
 * refusal is only useful if it is CORRECTABLE — the reviewed draft keeps the
 * stale `missingFields` entry after the user picks a real color, so the
 * "still missing?" predicate has to look at the CURRENT color, and the editor
 * needs the same vocabulary to offer. Pure (no React, no DB) so all of that
 * stays unit-testable.
 */

/**
 * `null` when the color is committable (or none was requested — the writer's
 * default then honestly matches the preview's "Default"). Otherwise the exact
 * guidance the user sees.
 */
export function projectColorMissingField(
  color: string | null | undefined,
): DraftMissingField | null {
  const word = typeof color === 'string' ? color.trim() : '';
  if (word.length === 0) return null;
  if (resolveCommandProjectColorHex(word) !== null) return null;
  return {
    field: 'color',
    message: `Choose a supported Project color (${committableColorLabels()}).`,
  };
}

/**
 * True while a REQUESTED color is still uncommittable. Drives the "needs
 * input" filter, so correcting the color removes the guidance instead of
 * leaving a stale error pinned to the reviewed draft.
 */
export function isProjectColorFieldStillMissing(color: string | null | undefined): boolean {
  return projectColorMissingField(color) !== null;
}

/**
 * The human-facing spelling of a draft's color: the canonical vocabulary word
 * when one was requested, "Default" when none was (the writer's palette
 * default then honestly matches the preview). Review and editor share it so a
 * previewed color and a stored color can never disagree.
 */
export function resolveProjectColorLabel(color: string | null | undefined): string {
  const word = typeof color === 'string' ? color.replace(/\s+/g, ' ').trim().toLowerCase() : '';
  if (word.length === 0) return 'Default';
  const hex = resolveCommandProjectColorHex(word);
  if (hex === null) return 'Needs a supported color';
  return (
    COMMAND_PROJECT_COLOR_WORDS.find((candidate) => COMMAND_PROJECT_COLOR_HEX[candidate] === hex) ??
    word
  );
}

/**
 * The editor's write for the color field: an empty value means "use the
 * normal default", anything else is normalized to the vocabulary's spelling
 * so the picker can highlight it and the executor can resolve it.
 */
export function applyProjectColorEdit(value: string): string | null {
  const trimmed = value.replace(/\s+/g, ' ').trim();
  return trimmed.length > 0 ? trimmed.toLowerCase() : null;
}
