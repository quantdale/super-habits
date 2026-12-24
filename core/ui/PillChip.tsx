import { useState } from 'react';
import { Animated, Platform, Pressable } from 'react-native';
import { Text } from '@/core/ui/Text';
import { useAppTheme } from '@/core/providers/themeContext';
import { radius, size, spacing, springs, typography } from '@/core/theme/designTokens';
import { readableAccent, tintOver } from '@/core/theme/contrast';
import { useReducedMotion } from '@/core/theme/motion';
import { USE_NATIVE_DRIVER } from '@/core/ui/nativeDriver';

type Props = {
  label: string;
  accessibilityLabel?: string;
  active: boolean;
  /** Tints the chosen chip instead of filling it with the button colour. */
  color?: string;
  disabled?: boolean;
  onPress: () => void;
  icon?: React.ReactNode; // optional decorative prefix
};

export type ChipProps = Props;

/**
 * Compact pill for one choice out of a few. The chosen one is solid, the others sit on a quiet
 * fill, so the difference is one of lightness and not only of hue.
 *
 * Native retains its 40pt face plus hitSlop. Web uses a real 44px DOM face, because
 * react-native-web does not expand hit boxes through hitSlop. A long label wraps instead of
 * running out of its row (SYS-18).
 */
export function Chip({
  label,
  accessibilityLabel,
  active,
  color,
  disabled = false,
  onPress,
  icon,
}: Props) {
  const { tokens, resolvedTheme } = useAppTheme();
  const reducedMotion = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));

  const settle = (toValue: number) => {
    if (reducedMotion) {
      scale.setValue(1);
      return;
    }
    Animated.spring(scale, {
      toValue,
      useNativeDriver: USE_NATIVE_DRIVER,
      ...springs.press,
    }).start();
  };

  const tint = color ? tintOver(tokens.surface, color, resolvedTheme === 'dark' ? 0.22 : 0.16) : '';
  const activeFace = color ? tint : tokens.button;
  const activeInk = color ? readableAccent(color, tint) : tokens.buttonText;
  const ink = active ? activeInk : tokens.text;

  return (
    <Animated.View
      style={{
        transform: [{ scale }],
        marginRight: spacing.sm,
        marginBottom: spacing.sm,
        maxWidth: '100%',
      }}
    >
      <Pressable
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => settle(0.97)}
        onPressOut={() => settle(1)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ selected: active, disabled }}
        // `accessibilityState` does not reach the DOM in this react-native-web version, so a
        // toggle also needs `aria-pressed` (W13).
        aria-pressed={active}
        hitSlop={{ top: 2, bottom: 2 }}
        cssInterop={false}
        style={({ pressed }) => ({
          borderRadius: radius.full,
          borderWidth: 1,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.xs + 2,
          minHeight: Platform.OS === 'web' ? size.webTouchTargetMin : 40,
          minWidth: Platform.OS === 'web' ? size.webTouchTargetMin : undefined,
          maxWidth: '100%',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.xs,
          backgroundColor: active ? activeFace : tokens.chipBackground,
          borderColor: active ? (color ?? activeFace) : 'transparent',
          opacity: disabled ? 0.55 : pressed ? 0.84 : 1,
        })}
      >
        {icon ? <Text style={{ ...typography.label, color: ink }}>{icon}</Text> : null}
        <Text variant="label" style={{ color: ink, flexShrink: 1 }}>
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

/** Back-compat alias: callers keep importing `PillChip` unchanged. */
export const PillChip = Chip;
