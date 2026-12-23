import { MaterialIcons } from '@expo/vector-icons';
import { ActivityIndicator, Platform, Pressable, View, type TextStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Text } from '@/core/ui/Text';
import { useAppTheme } from '@/core/providers/themeContext';
import { size, spacing, typography } from '@/core/theme/designTokens';
import { inkOnFill, readableAccent, readableSurface } from '@/core/theme/contrast';
import { useReducedMotion } from '@/core/theme/motion';
import { useKeyboardFocusRing } from '@/core/ui/useKeyboardFocusRing';
import { REWARD_HUES, SECTION_ON_BRIGHT_INK } from '@/constants/sectionColors';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | /** Celebration-scale tactile treatment (gamification milestones). */ 'celebrate';
export type ButtonSize = 'sm' | 'md' | 'lg';

type ButtonProps = {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** Overrides the primary fill (keeps contrast enforcement). */
  color?: string;
  size?: ButtonSize;
  icon?: keyof typeof MaterialIcons.glyphMap;
  disabled?: boolean;
  /** Shows an inline spinner instead of the label and suppresses presses. */
  loading?: boolean;
  fullWidth?: boolean;
  className?: string;
  /**
   * The surface this button is painted ON, when it is not the theme surface.
   * A `ghost` button draws no face, so its label has to resolve against the
   * fill behind it — on a hero Card that is the fixed section bright face, not
   * `tokens.background` (the default).
   */
  onColor?: string;
};

const SIZES: Record<
  ButtonSize,
  { height: number; borderRadius: number; padding: number; label: TextStyle }
> = {
  sm: { height: 36, borderRadius: 10, padding: spacing.md, label: typography.label },
  md: {
    height: size.buttonHeight,
    borderRadius: 12,
    padding: spacing.lg,
    label: typography.button,
  },
  lg: {
    height: size.buttonHeightLg,
    borderRadius: 14,
    padding: spacing.xl,
    label: { ...typography.button, fontSize: typography.button.fontSize + 1 },
  },
};

function iconSizeFor(label: TextStyle): number {
  const fontSize = typeof label.fontSize === 'number' ? label.fontSize : 16;
  return Math.round(fontSize) + 4;
}

const COMPACT_TOUCH_TARGET = 44;
const SM_TOUCH_SLOP_VERTICAL = (COMPACT_TOUCH_TARGET - SIZES.sm.height) / 2;

/**
 * Momentum Mosaic Button: crisp 1px secondary border, clean solid primary fill,
 * and smooth pressed scale/opacity feedback that honours reduced motion.
 */
export function Button({
  label,
  accessibilityLabel,
  onPress,
  variant = 'primary',
  color,
  size: sizeRole = 'md',
  icon,
  disabled = false,
  loading = false,
  fullWidth = false,
  className,
  onColor,
}: ButtonProps) {
  const { tokens } = useAppTheme();
  const reducedMotion = useReducedMotion();
  const focusRing = useKeyboardFocusRing(tokens.accent);
  const scale = useSharedValue(1);
  const inactive = disabled || loading;
  const metrics = SIZES[sizeRole];
  const isCelebration = variant === 'celebrate';
  const solid = variant === 'primary' || variant === 'danger' || isCelebration;

  const face = color ?? (variant === 'danger' ? tokens.dangerSolid : tokens.button);
  const solidFace =
    solid && color
      ? readableSurface(face, variant === 'danger' ? tokens.onSolid : tokens.buttonText)
      : face;

  const faceColor = inactive
    ? tokens.surfaceSunken
    : variant === 'secondary'
      ? tokens.surface
      : variant === 'ghost'
        ? 'transparent'
        : isCelebration && !color
          ? REWARD_HUES.accent.bright
          : solidFace;

  const solidInk =
    variant === 'danger' ? inkOnFill(solidFace, '#FFFFFF', '#10131A') : tokens.buttonText;
  const labelColor = inactive
    ? tokens.textSubtle
    : isCelebration && !color
      ? REWARD_HUES.accent.text
      : solid
        ? solidInk
        : onColor
          ? inkOnFill(
              onColor,
              readableAccent(color ?? tokens.button, onColor),
              SECTION_ON_BRIGHT_INK,
            )
          : readableAccent(
              color ?? tokens.button,
              variant === 'ghost' ? tokens.background : tokens.surface,
            );

  const settle = (toValue: number) => {
    if (reducedMotion || inactive) {
      scale.value = 1;
      return;
    }
    scale.value = withSpring(toValue, {
      stiffness: 360,
      damping: 18,
    });
  };

  const animatedScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const minHeight =
    Platform.OS === 'web' ? Math.max(metrics.height, size.webTouchTargetMin) : metrics.height;

  return (
    <View
      className={className}
      style={{ alignSelf: fullWidth ? 'stretch' : 'flex-start', maxWidth: '100%' }}
    >
      <Animated.View style={animatedScaleStyle}>
        <Pressable
          disabled={inactive}
          onPress={onPress}
          onPressIn={() => settle(0.98)}
          onPressOut={() => settle(1)}
          onFocus={focusRing.onFocus}
          onBlur={focusRing.onBlur}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityState={{ disabled: inactive, busy: loading }}
          hitSlop={
            sizeRole === 'sm'
              ? { top: SM_TOUCH_SLOP_VERTICAL, bottom: SM_TOUCH_SLOP_VERTICAL }
              : undefined
          }
          cssInterop={false}
          style={({ pressed }) => [
            {
              minHeight,
              paddingVertical: spacing.xs,
              minWidth: Platform.OS === 'web' ? size.webTouchTargetMin : undefined,
              paddingHorizontal: metrics.padding,
              borderRadius: metrics.borderRadius,
              backgroundColor: faceColor,
              borderWidth: variant === 'secondary' ? 1 : 0,
              borderColor: variant === 'secondary' ? tokens.border : 'transparent',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: spacing.sm,
              opacity: pressed && !inactive ? 0.84 : 1,
            },
            focusRing.focusRingStyle,
          ]}
        >
          {loading ? (
            <ActivityIndicator size="small" color={labelColor} />
          ) : (
            <>
              {icon ? (
                <MaterialIcons name={icon} size={iconSizeFor(metrics.label)} color={labelColor} />
              ) : null}
              <Text
                style={{
                  ...metrics.label,
                  color: labelColor,
                  textAlign: 'center',
                  flexShrink: 1,
                }}
              >
                {label}
              </Text>
            </>
          )}
        </Pressable>
      </Animated.View>
    </View>
  );
}
