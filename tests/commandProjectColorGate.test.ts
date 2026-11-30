import { describe, expect, it } from 'vitest';
import {
  applyProjectColorEdit,
  isProjectColorFieldStillMissing,
  projectColorMissingField,
  resolveProjectColorLabel,
} from '@/features/command/commandProjectColor';
import {
  COMMAND_PROJECT_COLOR_HEX,
  COMMAND_PROJECT_COLOR_WORDS,
  committableColorLabels,
  resolveCommandProjectColorHex,
} from '@/features/command/command.v2.domain';

/**
 * The `create_project` color gate is one pure module shared by the review's
 * missing-field lifecycle, the on-screen needs-input list, the editor's picker,
 * and the executor. These pin the contract each of those surfaces relies on:
 * an unsupported word is a RECOVERABLE refusal (not a permanently disabled
 * confirm), and a requested color always maps to exactly one committable hex.
 */

describe('command project color gate', () => {
  it('treats an unrequested color as satisfied (the writer default matches "Default")', () => {
    expect(projectColorMissingField(null)).toBeNull();
    expect(projectColorMissingField(undefined)).toBeNull();
    expect(projectColorMissingField('   ')).toBeNull();
    expect(isProjectColorFieldStillMissing(null)).toBe(false);
  });

  it('accepts every committable word, case- and whitespace-insensitively', () => {
    for (const word of COMMAND_PROJECT_COLOR_WORDS) {
      expect(projectColorMissingField(word), word).toBeNull();
      expect(isProjectColorFieldStillMissing(word.toUpperCase()), word).toBe(false);
      expect(isProjectColorFieldStillMissing(`  ${word}  `), word).toBe(false);
    }
  });

  it('names the committable vocabulary in the guidance for an unsupported word', () => {
    const missing = projectColorMissingField('navy');
    expect(missing).toEqual({
      field: 'color',
      message: `Choose a supported Project color (${committableColorLabels()}).`,
    });
  });

  it('labels colors canonically and never echoes an uncommittable word as a promise', () => {
    expect(resolveProjectColorLabel(null)).toBe('Default');
    expect(resolveProjectColorLabel('Teal')).toBe('teal');
    // Aliases collapse onto the canonical spelling.
    expect(resolveProjectColorLabel('emerald')).toBe('green');
    expect(resolveProjectColorLabel('purple')).toBe('violet');
    expect(resolveProjectColorLabel('navy')).toBe('Needs a supported color');
  });

  it('normalizes an edit so the picker and the writer agree', () => {
    expect(applyProjectColorEdit('  Teal ')).toBe('teal');
    expect(applyProjectColorEdit('')).toBeNull();
    expect(applyProjectColorEdit('   ')).toBeNull();
  });

  it('offers one chip per distinct color and maps each to that hex', () => {
    const hexes = COMMAND_PROJECT_COLOR_WORDS.map(
      (word) => resolveCommandProjectColorHex(word) ?? '',
    );
    expect(new Set(hexes).size).toBe(hexes.length);
    for (const word of COMMAND_PROJECT_COLOR_WORDS) {
      expect(resolveCommandProjectColorHex(word)).toBe(COMMAND_PROJECT_COLOR_HEX[word]);
    }
    // Aliases still resolve, they just are not offered twice.
    expect(resolveCommandProjectColorHex('emerald')).toBe(COMMAND_PROJECT_COLOR_HEX.green);
    expect(resolveCommandProjectColorHex('navy')).toBeNull();
  });
});
