import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { fonts, spacing } from '@/core/theme/designTokens';
import { Text } from '@/core/ui/Text';

export type MetricTrioItem = {
  id?: string;
  value: string | number;
  label: string;
  valueColor?: string;
  accessibilityLabel?: string;
};

export type MetricTrioProps = {
  items: readonly MetricTrioItem[];
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * 3-column compact Momentum Mosaic metric strip.
 * Uses `tokens.surfaceElevated`, `borderRadius: 11`, tabular-nums bold value,
 * and muted caption label.
 */
export function MetricTrio({ items, style, testID }: MetricTrioProps) {
  const { tokens } = useAppTheme();

  return (
    <View testID={testID} style={[styles.grid, style]}>
      {items.map((item, index) => (
        <View
          key={item.id ?? `${item.label}-${index}`}
          accessibilityLabel={item.accessibilityLabel ?? `${item.label}: ${item.value}`}
          style={[
            styles.cell,
            {
              backgroundColor: tokens.surfaceElevated,
              borderColor: tokens.border,
            },
          ]}
        >
          <Text style={[styles.value, { color: item.valueColor ?? tokens.text }]} numberOfLines={1}>
            {item.value}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1} style={styles.label}>
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.sm + 2,
    width: '100%',
  },
  cell: {
    flex: 1,
    minWidth: 0,
    borderRadius: 11,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 12,
    gap: 2,
  },
  value: {
    fontSize: 20,
    lineHeight: 24,
    fontFamily: fonts.bold,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.2,
  },
  label: {
    marginTop: 1,
  },
});
