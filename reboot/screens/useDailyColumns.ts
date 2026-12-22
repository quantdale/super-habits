import { useWindowDimensions } from 'react-native';
import { STUDIO_LAYOUT } from '@/reboot/theme';

/** True when `minWidth` of studio canvas is available at the current text size. */
export function useDailyColumns(minWidth = 650) {
  const { width, fontScale } = useWindowDimensions();
  const canvas =
    width >= STUDIO_LAYOUT.railBreakpoint
      ? width - STUDIO_LAYOUT.railWidth - STUDIO_LAYOUT.wideGutter * 2
      : width - STUDIO_LAYOUT.gutter * 2;
  return canvas / fontScale >= minWidth;
}
