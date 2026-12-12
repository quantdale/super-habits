import { describe, expect, it } from 'vitest';
import {
  DANGER_HUE,
  MODULE_TILES,
  REWARD_COLORS,
  REWARD_HUES,
  REWARD_TEXT_COLORS,
  SECTION_COLORS,
  SECTION_COLORS_LIGHT,
  SECTION_HUES,
  SECTION_ON_BRIGHT_INK,
  SECTION_TEXT_COLORS,
  SECTION_TEXT_COLORS_DARK,
  getRewardAccents,
  getSectionAccents,
} from '@/constants/sectionColors';
import { contrastRatio } from '@/core/theme/contrast';

describe('SECTION_HUES (Momentum Mosaic)', () => {
  it('pins every section hue to the Momentum Mosaic palette', () => {
    expect(SECTION_HUES.todos.bright).toBe('#C6DBFF');
    expect(SECTION_HUES.habits.bright).toBe('#D1ED9A');
    expect(SECTION_HUES.focus.bright).toBe('#DED0FA');
    expect(SECTION_HUES.workout.bright).toBe('#FFC9AF');
    expect(SECTION_HUES.calories.bright).toBe('#BCE9DB');
    expect(SECTION_HUES.health.bright).toBe('#BCE9DB');
  });

  it('pins MODULE_TILES to the owner-approved Momentum Mosaic hexes and verifies AA contrast', () => {
    expect(MODULE_TILES.today.tile).toBe('#FFE096');
    expect(MODULE_TILES.todos.tile).toBe('#C6DBFF');
    expect(MODULE_TILES.habits.tile).toBe('#D1ED9A');
    expect(MODULE_TILES.focus.tile).toBe('#DED0FA');
    expect(MODULE_TILES.workout.tile).toBe('#FFC9AF');
    expect(MODULE_TILES.nutrition.tile).toBe('#BCE9DB');

    for (const [key, palette] of Object.entries(MODULE_TILES)) {
      const inkRatio = contrastRatio(palette.ink, palette.tile);
      expect(inkRatio, `${key}: ink on tile — ${inkRatio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        4.5,
      );
      const fillRatio = contrastRatio(palette.onTileFill, palette.tile);
      expect(
        fillRatio,
        `${key}: onTileFill on tile — ${fillRatio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(3.0);
    }
  });

  it('maps the legacy flat maps to the active tiers', () => {
    expect(SECTION_COLORS.habits).toBe(SECTION_HUES.habits.bright);
    expect(SECTION_TEXT_COLORS.habits).toBe(SECTION_HUES.habits.solid);
    expect(SECTION_TEXT_COLORS_DARK.habits).toBe(SECTION_HUES.habits.bright);
    expect(SECTION_COLORS_LIGHT.habits).toBe(SECTION_HUES.habits.tintLight);
    expect(DANGER_HUE.solid).toBe('#C4342D');
  });
});

describe('getSectionAccents & getRewardAccents', () => {
  it('uses bright fills, solid text, and tintLight for light appearance', () => {
    const accents = getSectionAccents('light');
    expect(accents.todos).toEqual({
      fill: SECTION_HUES.todos.bright,
      text: SECTION_HUES.todos.solid,
      tint: SECTION_HUES.todos.tintLight,
    });
  });

  it('uses bright fills, dark text, and tintDark for dark appearance', () => {
    const accents = getSectionAccents('dark');
    expect(accents.habits).toEqual({
      fill: SECTION_HUES.habits.bright,
      text: SECTION_HUES.habits.bright,
      tint: SECTION_HUES.habits.tintDark,
    });
  });

  it('supports per-theme section overrides', () => {
    const override = { fill: '#38BDF8', text: '#38BDF8', tint: '#38BDF81F' };
    const accents = getSectionAccents('dark', { todos: override });
    expect(accents.todos).toEqual(override);
  });

  it('resolves reward accents cleanly for light and dark', () => {
    const light = getRewardAccents('light');
    expect(light.accent).toEqual({ fill: REWARD_COLORS.accent, text: REWARD_TEXT_COLORS.accent });
    const dark = getRewardAccents('dark');
    expect(dark.accent).toEqual({ fill: REWARD_COLORS.accent, text: REWARD_COLORS.accent });
  });
});

describe('Momentum Mosaic fill/label contrast', () => {
  const SECTION_KEYS = Object.keys(SECTION_HUES) as (keyof typeof SECTION_HUES)[];

  it('dark ink on every bright pastel fill clears 4.5:1 AA', () => {
    for (const key of SECTION_KEYS) {
      const ratio = contrastRatio(SECTION_ON_BRIGHT_INK, SECTION_HUES[key].bright);
      expect(ratio, `${key}: ink on bright — ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('white labels on the solid tier clear 4.5:1 AA', () => {
    for (const key of SECTION_KEYS) {
      const ratio = contrastRatio('#FFFFFF', SECTION_HUES[key].solid);
      expect(ratio, `${key}: white on solid — ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('light solid text clears 4.5:1 on tintLight and dark bright text clears 4.5:1 on tintDark', () => {
    for (const key of SECTION_KEYS) {
      const lightRatio = contrastRatio(SECTION_HUES[key].solid, SECTION_HUES[key].tintLight);
      expect(lightRatio, `${key}: solid on tintLight`).toBeGreaterThanOrEqual(4.5);
      const darkRatio = contrastRatio(SECTION_TEXT_COLORS_DARK[key], SECTION_HUES[key].tintDark);
      expect(darkRatio, `${key}: bright on tintDark`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('reward labels on bright faces clear 4.5:1 AA with dark ink', () => {
    for (const key of ['accent', 'streak', 'frozen', 'badge'] as const) {
      const ratio = contrastRatio(SECTION_ON_BRIGHT_INK, REWARD_HUES[key].bright);
      expect(ratio, `${key}: ink on bright`).toBeGreaterThanOrEqual(4.5);
    }
    for (const key of Object.keys(REWARD_TEXT_COLORS) as (keyof typeof REWARD_TEXT_COLORS)[]) {
      const ratio = contrastRatio(REWARD_TEXT_COLORS[key], '#FFFEFB');
      expect(ratio, `${key}: text tone on light surface`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
