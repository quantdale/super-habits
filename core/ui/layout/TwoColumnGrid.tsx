import type { ReactNode } from 'react';
import { useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

const TWO_COLUMN_BREAKPOINT = 960;
const DEFAULT_GAP = 16;

export type TwoColumnGridProps = {
  primary: ReactNode;
  secondary?: ReactNode;
  gap?: number;
  breakpoint?: number;
  reverseOnMobile?: boolean;
  style?: StyleProp<ViewStyle>;
  primaryStyle?: StyleProp<ViewStyle>;
  secondaryStyle?: StyleProp<ViewStyle>;
};

/**
 * Momentum Mosaic responsive 2-column layout:
 * - `width >= 960px`: `1.6fr` primary / `1fr` secondary rail with 16px gap
 * - `width < 960px`: stacked single column with 16px gap
 */
export function TwoColumnGrid({
  primary,
  secondary,
  gap = DEFAULT_GAP,
  breakpoint = TWO_COLUMN_BREAKPOINT,
  reverseOnMobile = false,
  style,
  primaryStyle,
  secondaryStyle,
}: TwoColumnGridProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= breakpoint;

  if (!secondary) {
    return (
      <View className="w-full min-w-0" style={[primaryStyle, style]}>
        {primary}
      </View>
    );
  }

  if (isWide) {
    return (
      <View className="w-full flex-row" style={[{ gap, alignItems: 'flex-start' }, style]}>
        <View className="min-w-0" style={[{ flex: 1.6 }, primaryStyle]}>
          {primary}
        </View>
        <View className="min-w-0 flex-1" style={secondaryStyle}>
          {secondary}
        </View>
      </View>
    );
  }

  return (
    <View className="w-full flex-col" style={[{ gap }, style]}>
      {reverseOnMobile ? (
        <>
          <View className="w-full min-w-0" style={secondaryStyle}>
            {secondary}
          </View>
          <View className="w-full min-w-0" style={primaryStyle}>
            {primary}
          </View>
        </>
      ) : (
        <>
          <View className="w-full min-w-0" style={primaryStyle}>
            {primary}
          </View>
          <View className="w-full min-w-0" style={secondaryStyle}>
            {secondary}
          </View>
        </>
      )}
    </View>
  );
}
