import { createContext, useContext } from 'react';
import type { RewardAccent, RewardKey, SectionAccent, SectionKey } from '@/constants/sectionColors';
import type { ThemeDefinition, ThemeId, ThemeTokens } from '@/core/theme';

/** `studio` (nothing stored) follows the active world; the others are explicit choices. */
export type ThemeMode = 'studio' | 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';
export type SystemTheme = 'light' | 'dark' | 'unspecified' | null;

export type ThemeContextValue = {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  themeId: ThemeId;
  slots: Readonly<{ lightThemeId: ThemeId; darkThemeId: ThemeId }>;
  theme: ThemeDefinition;
  tokens: ThemeTokens;
  sectionAccents: Record<SectionKey, SectionAccent>;
  rewardAccents: Record<RewardKey, RewardAccent>;
  setMode: (nextMode: ThemeMode) => void;
  /** Report the active world's appearance. Never stored; only `studio` mode reads it. */
  setStudioAppearance: (appearance: ResolvedTheme) => void;
  setTheme: (id: ThemeId) => void;
};

export function resolveTheme(
  mode: ThemeMode,
  system: SystemTheme,
  studio: ResolvedTheme,
): ResolvedTheme {
  if (mode === 'studio') return studio;
  if (mode === 'light') return 'light';
  if (mode === 'dark') return 'dark';
  return system === 'dark' ? 'dark' : 'light';
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useAppTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useAppTheme must be used within ThemeProvider');
  }
  return context;
}

export { ThemeContext };
