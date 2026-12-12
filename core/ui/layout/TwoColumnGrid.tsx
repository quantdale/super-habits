import type { ReactNode } from 'react';
import {
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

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
    return <View style={[styles.singleColumn, primaryStyle, style]}>{primary}</View>;
  }

  if (isWide) {
    return (
      <View style={[styles.row, { gap }, style]}>
        <View style={[styles.primaryWide, primaryStyle]}>{primary}</View>
        <View style={[styles.secondaryWide, secondaryStyle]}>{secondary}</View>
      </View>
    );
  }

  return (
    <View style={[styles.stacked, { gap }, style]}>
      {reverseOnMobile ? (
        <>
          <View style={[styles.stackedSlot, secondaryStyle]}>{secondary}</View>
          <View style={[styles.stackedSlot, primaryStyle]}>{primary}</View>
        </>
      ) : (
        <>
          <View style={[styles.stackedSlot, primaryStyle]}>{primary}</View>
          <View style={[styles.stackedSlot, secondaryStyle]}>{secondary}</View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  singleColumn: {
    width: '100%',
    minWidth: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    width: '100%',
  },
  primaryWide: {
    flex: 1.6,
    minWidth: 0,
  },
  secondaryWide: {
    flex: 1,
    minWidth: 0,
  },
  stacked: {
    flexDirection: 'column',
    width: '100%',
  },
  stackedSlot: {
    width: '100%',
    minWidth: 0,
  },
});
