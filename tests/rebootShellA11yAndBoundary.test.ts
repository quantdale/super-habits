import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dialogA11yProps } from '@/core/ui/dialogA11y';
import { describeSectionCrash } from '@/core/ui/sectionErrorBoundary.model';
import { WORLD_ORDER, WORLD_PALETTES, pickOnFillInk } from '@/reboot/theme';

const ROOT = resolve(__dirname, '..');

function readRepoFile(relPath: string): string {
  return readFileSync(resolve(ROOT, relPath), 'utf8');
}

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function compositeOver(color: string, backdropHex: string): string {
  if (color.startsWith('#')) return color;
  const match = /rgba?\(([^)]+)\)/.exec(color);
  if (!match) return backdropHex;
  const [r, g, b, a = 1] = match[1].split(',').map((part) => Number.parseFloat(part.trim()));
  const cleanBg = backdropHex.replace('#', '');
  const br = parseInt(cleanBg.slice(0, 2), 16);
  const bg = parseInt(cleanBg.slice(2, 4), 16);
  const bb = parseInt(cleanBg.slice(4, 6), 16);
  const rr = Math.round(r * a + br * (1 - a));
  const rg = Math.round(g * a + bg * (1 - a));
  const rb = Math.round(b * a + bb * (1 - a));
  return `#${[rr, rg, rb].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

describe('All 4 World palettes WCAG AA contrast calibration', () => {
  const accentKeys = [
    'coral',
    'green',
    'blue',
    'amber',
    'amberDeep',
    'violet',
    'pink',
    'cyan',
  ] as const;
  const surfaceKeys = ['bg', 'surface', 'surfaceRaised', 'surfaceSubtle', 'surfaceWarm'] as const;

  it('meets WCAG AA (>= 4.5:1) for every text accent on all surfaces and soft washes in all 4 worlds', () => {
    for (const id of WORLD_ORDER) {
      const palette = WORLD_PALETTES[id];
      for (const accentKey of accentKeys) {
        const fg = palette[accentKey];
        for (const surfaceKey of surfaceKeys) {
          const bg = palette[surfaceKey];
          expect(
            contrastRatio(fg, bg),
            `${id}.${accentKey} (${fg}) on ${surfaceKey} (${bg})`,
          ).toBeGreaterThanOrEqual(4.5);
        }
        const softKey = `${accentKey.replace('Deep', '')}Soft` as
          | 'coralSoft'
          | 'greenSoft'
          | 'blueSoft'
          | 'amberSoft'
          | 'violetSoft'
          | 'pinkSoft'
          | 'cyanSoft';
        for (const host of [palette.surface, palette.surfaceRaised, palette.surfaceSubtle]) {
          const resolvedSoft = compositeOver(palette[softKey], host);
          expect(
            contrastRatio(fg, resolvedSoft),
            `${id}.${accentKey} (${fg}) on ${softKey} over ${host}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
    expect(contrastRatio(WORLD_PALETTES.atelier.amber, '#FDF6EB')).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps navigation labels, icons and keyboard focus legible on the rail and dock', () => {
    for (const id of WORLD_ORDER) {
      const palette = WORLD_PALETTES[id];
      const dock = compositeOver(palette.dockBg, palette.bg);
      for (const bg of [palette.railBg, dock]) {
        expect(contrastRatio(palette.inkSoft, bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(palette.blue, bg)).toBeGreaterThanOrEqual(3);
        for (const key of accentKeys) {
          const [r, g, b] = [1, 3, 5].map((offset) =>
            parseInt(palette[key].slice(offset, offset + 2), 16),
          );
          const selected = compositeOver(`rgba(${r},${g},${b},${0x1a / 255})`, bg);
          expect(contrastRatio(palette.ink, selected)).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(palette[key], selected)).toBeGreaterThanOrEqual(3);
        }
      }
      expect(
        contrastRatio(palette.pink, compositeOver(palette.pinkSoft, dock)),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('picks high-contrast button/chip ink (>= 4.5:1) for every filled accent across all 4 worlds', () => {
    for (const id of WORLD_ORDER) {
      const palette = WORLD_PALETTES[id];
      for (const accentKey of [...accentKeys, 'volt'] as const) {
        const bg = palette[accentKey];
        const ink = pickOnFillInk(bg);
        expect(
          contrastRatio(ink, bg),
          `${id}.${accentKey} (${bg}) with ink ${ink}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe('V2 modal dialog and shell accessibility contracts', () => {
  it('names V2 dialogs via dialogA11yProps without empty labels', () => {
    for (const title of [
      'Add to Your Day',
      'Choose Your World',
      'Settings',
      'New Habit',
      'Plate a Dish',
    ]) {
      expect(dialogA11yProps({ title })).toEqual({ 'aria-label': title });
    }
  });

  it('wires SectionErrorBoundary around active studios and Settings in RebootAppShell', () => {
    const shell = readRepoFile('reboot/shell/RebootAppShell.tsx');
    expect(shell).toContain(
      "import { SectionErrorBoundary } from '@/core/ui/SectionErrorBoundary'",
    );
    expect(shell).toContain('<SectionErrorBoundary');
    expect(shell).toContain('key={displayedSection}');
    expect(shell).toContain('onOpenSettings={openSettings}');
    expect(shell).toContain('contentNativeID="sh-section-panel-settings"');
    expect(shell).toContain(
      '<SectionErrorBoundary label="Settings" onDismiss={handleCloseSettings}>',
    );
    expect(describeSectionCrash('Today')).toBe('Today could not be shown');
    expect(describeSectionCrash('Settings')).toBe('Settings could not be shown');
  });

  it('wires ARIA tab/tabpanel attributes, roving tabindex, and arrow/Home/End navigation in RebootAppShell', () => {
    const shell = readRepoFile('reboot/shell/RebootAppShell.tsx');
    expect(shell).toContain('nativeID={`sh-section-tab-${item.id}`}');
    expect(shell).toContain("'aria-controls': `sh-section-panel-${item.id}`");
    expect(shell).toContain('tabIndex: isRovingStop ? 0 : -1');
    expect(shell).toContain("role: 'tabpanel'");
    expect(shell).toContain("'aria-labelledby': `sh-section-tab-${displayedSection}`");
    expect(shell).toContain("event.key === ' '");
    expect(shell).toContain("event.key === 'ArrowRight'");
    expect(shell).toContain("event.key === 'ArrowLeft'");
    expect(shell).toContain("event.key === 'Home'");
    expect(shell).toContain("event.key === 'End'");
    expect(shell).not.toContain('data-testid');
  });

  it('provides reusable V2ModalDialog with focus trap, Escape dismiss, and focus restoration', () => {
    const dialog = readRepoFile('reboot/components/V2ModalDialog.tsx');
    expect(dialog).toContain('dialogA11yProps');
    expect(dialog).toContain('accessibilityViewIsModal');
    expect(dialog).toContain("event.key === 'Escape'");
    expect(dialog).toContain("event.key !== 'Tab'");
    expect(dialog).toContain('previouslyFocused.focus()');
    expect(dialog).not.toContain('data-testid');
  });

  it('wires unsaved meal draft protection and semantic input labels in the Nutrition log sheet', () => {
    const kitchen = readRepoFile('reboot/screens/FlavorKitchenScreen.tsx');
    const sheet = readRepoFile('reboot/nutrition/LogFoodSheet.tsx');
    expect(kitchen).toContain('title="Log food"');
    expect(kitchen).toContain('<LogFoodSheet');
    expect(sheet).toContain("import { useUnsavedDraft } from '@/core/ui/unsavedDrafts'");
    expect(sheet).toContain('useUnsavedDraft(hasUnsavedMealDraft, mealDraftSnapshot)');
    expect(sheet).toContain('accessibilityLabel="Meal name"');
    expect(sheet).toContain('accessibilityLabel="Calories (kcal)"');
    expect(sheet).toContain("a11y: 'Protein (g)'");
    expect(sheet).toContain("a11y: 'Carbs (g)'");
    expect(sheet).toContain("a11y: 'Fat (g)'");
    expect(kitchen).not.toContain('data-testid');
    expect(sheet).not.toContain('data-testid');
  });

  it('applies V2ModalDialog across HabitGardenScreen, QuestBoardScreen, and EnergyArenaScreen without data-testid', () => {
    const habits = readRepoFile('reboot/screens/HabitGardenScreen.tsx');
    const tasks = readRepoFile('reboot/screens/QuestBoardScreen.tsx');
    const arena = readRepoFile('reboot/screens/EnergyArenaScreen.tsx');

    expect(habits).toContain('title="New Habit"');
    expect(habits).not.toContain('<Modal');
    expect(habits).not.toContain('data-testid');

    expect(tasks).toContain('title="Remove Task"');
    expect(tasks).not.toContain('<Modal');
    expect(tasks).not.toContain('data-testid');

    expect(arena).toContain('title="Create Routine"');
    expect(arena).not.toContain('<Modal');
    expect(arena).not.toContain('data-testid');
  });

  it('enforces 44px touch targets, high-contrast button/chip fills, visible input focus rings, Quick Add opener restore, and offline Ionicons', () => {
    const kit = readRepoFile('reboot/components/TactileKit.tsx');
    expect(kit).toContain('pickOnFillInk');
    expect(kit).toContain('minHeight: 44');
    expect(kit).toContain('minWidth: 44');
    expect(kit).not.toContain('#0EA5E9');
    expect(kit).not.toContain('rgba(255,255,255,0.24)');
    expect(kit).not.toContain('data-testid');

    const css = readRepoFile('global.css');
    expect(css).not.toContain('outline: none');
    expect(css).toContain('outline: 2px solid var(--sh-focus-ring');

    const shell = readRepoFile('reboot/shell/RebootAppShell.tsx');
    expect(shell).toContain('focusFirstInput');
    expect(shell).toContain("autoFocus={Platform.OS !== 'web'}");
    expect(shell).toContain('duration: 70');

    const connectivity = readRepoFile('core/ui/ConnectivityIndicator.tsx');
    expect(connectivity).toContain("import { Ionicons } from '@expo/vector-icons'");
    expect(connectivity).toContain('name="cloud-offline-outline"');
    expect(connectivity).not.toContain('MaterialIcons');
  });
});
