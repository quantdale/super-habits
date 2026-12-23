import { useWorldTheme } from '@/reboot/theme';

/** Accent pairs that stay at 4.5:1 or better on every world surface. */
export function usePassportInk() {
  const { palette } = useWorldTheme();
  return {
    earned: palette.isDark ? '#8EF0BD' : palette.greenDeep,
    earnedBg: palette.isDark ? 'rgba(56, 196, 126, 0.18)' : palette.greenSoft,
    today: palette.isDark ? '#FFB8A8' : palette.coralDeep,
    level: palette.isDark ? '#FCE29B' : '#6E4500',
    levelBg: palette.isDark ? 'rgba(245, 181, 68, 0.18)' : '#FBF1DB',
  };
}
