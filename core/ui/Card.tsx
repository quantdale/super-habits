import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { SECTION_ON_BRIGHT_INK } from '@/constants/sectionColors';
import { Text } from '@/core/ui/Text';
import { useAppTheme } from '@/core/providers/themeContext';
import { spacing } from '@/core/theme/designTokens';
import { CardInkContext } from '@/core/ui/cardInk';

/**
 * Momentum Mosaic Card variants:
 * - `flat` / `standard` — crisp 1px `tokens.border`, `borderRadius: 16`, `tokens.surface`.
 * - `header`            — surface plus a quiet title row on the same surface.
 * - `stat`              — compact numeric tile.
 * - `card`              — interactive list surface with crisp 1px border (no bottom lip).
 * - `hero`              — colored emphasis surface (`borderRadius: 18`) with high-contrast ink.
 * - `inset`             — transparent sub-group container with no fill or border.
 */
export type CardVariant = 'flat' | 'card' | 'standard' | 'header' | 'stat' | 'hero' | 'inset';
export type CardFaceTone = 'bright' | 'solid';

const HERO_INK = SECTION_ON_BRIGHT_INK;

export type CardProps = {
  children: ReactNode;
  /** Tints the border with this hue at low alpha (never the body). */
  accentColor?: string;
  className?: string;
  variant?: CardVariant;
  /** Hero only: bright face + ink text (default) or solid face + white text. */
  faceTone?: CardFaceTone;
  headerTitle?: string;
  /** Shown below `headerTitle` (header variant only). */
  headerSubtitle?: string;
  headerRight?: ReactNode;
  /** Merged onto the outer card `View` (border applied first). */
  style?: StyleProp<ViewStyle>;
  /** Standard/header variants: replaces default inner padding when set (e.g. `p-0`). */
  innerClassName?: string;
  /** Accepted for compatibility; Momentum Mosaic cards are flat 1px-bordered surfaces. */
  flat?: boolean;
};

/** Adds an alpha channel to a hex color; non-hex values pass through. */
function withAlpha(color: string, opacity: number): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return color;
  const red = Number.parseInt(color.slice(1, 3), 16);
  const green = Number.parseInt(color.slice(3, 5), 16);
  const blue = Number.parseInt(color.slice(5, 7), 16);
  return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
}

export function Card({
  children,
  accentColor,
  className,
  variant = 'standard',
  faceTone = 'bright',
  headerTitle,
  headerSubtitle,
  headerRight,
  style,
  innerClassName,
}: CardProps) {
  const { tokens } = useAppTheme();
  const extra = className?.trim() ?? '';
  const hasConsumerVerticalMargin = /\b(mb-|my-)/.test(extra);
  const marginClass = hasConsumerVerticalMargin ? '' : 'mb-4';

  const isHero = variant === 'hero';
  const isInset = variant === 'inset';

  const backgroundColor = isHero
    ? (accentColor ?? tokens.primaryBright)
    : isInset
      ? 'transparent'
      : tokens.surface;
  const borderColor = accentColor && !isInset ? withAlpha(accentColor, 0.28) : tokens.border;

  const surfaceBorder: ViewStyle | null =
    isInset || isHero
      ? null
      : {
          borderWidth: 1,
          borderColor,
        };

  const rootStyle: StyleProp<ViewStyle> = [
    {
      borderRadius: isHero ? 18 : 16,
      backgroundColor,
    },
    surfaceBorder,
    style,
  ];

  const rootClass = ['overflow-hidden', marginClass, extra].filter(Boolean).join(' ');

  if (variant === 'header' || (headerTitle && (variant === 'standard' || variant === 'flat'))) {
    return (
      <View className={rootClass} style={rootStyle}>
        <View
          style={{
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.md + 2,
            paddingBottom: headerTitle && headerSubtitle ? spacing.xs : 0,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.md,
          }}
        >
          <View className="min-w-0 flex-1">
            {headerTitle ? (
              <Text variant="titleMd" style={{ color: tokens.text }} numberOfLines={1}>
                {headerTitle}
              </Text>
            ) : null}
            {headerSubtitle ? (
              <Text variant="caption" tone="muted" style={{ marginTop: 2 }} numberOfLines={2}>
                {headerSubtitle}
              </Text>
            ) : null}
          </View>
          {headerRight ? <View className="shrink-0">{headerRight}</View> : null}
        </View>
        <View className={innerClassName ?? 'p-4 pt-3'}>{children}</View>
      </View>
    );
  }

  if (variant === 'stat') {
    return (
      <View
        className={['items-center', rootClass].filter(Boolean).join(' ')}
        style={[rootStyle, { paddingVertical: spacing.md, paddingHorizontal: spacing.md }]}
      >
        {children}
      </View>
    );
  }

  if (isHero) {
    const ink = faceTone === 'solid' ? tokens.onSolid : HERO_INK;
    return (
      <CardInkContext.Provider value={ink}>
        <View className={rootClass} style={rootStyle}>
          <View className={innerClassName ?? 'p-5'}>{children}</View>
        </View>
      </CardInkContext.Provider>
    );
  }

  return (
    <View className={rootClass} style={rootStyle}>
      <View className={innerClassName ?? 'p-4'}>{children}</View>
    </View>
  );
}
