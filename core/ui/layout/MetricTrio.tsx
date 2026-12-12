import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { fonts } from '@/core/theme/designTokens';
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
    <View testID={testID} className="w-full flex-row items-stretch gap-2.5" style={style}>
      {items.map((item, index) => (
        <View
          key={item.id ?? `${item.label}-${index}`}
          accessibilityLabel={item.accessibilityLabel ?? `${item.label}: ${item.value}`}
          className="min-w-0 flex-1 gap-0.5 rounded-[11px] border px-3 py-2.5"
          style={{
            backgroundColor: tokens.surfaceElevated,
            borderColor: tokens.border,
          }}
        >
          <Text
            className="text-xl leading-6 tracking-tight"
            style={{
              fontFamily: fonts.bold,
              fontVariant: ['tabular-nums'],
              color: item.valueColor ?? tokens.text,
            }}
            numberOfLines={1}
          >
            {item.value}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1} className="mt-0.5">
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );
}
