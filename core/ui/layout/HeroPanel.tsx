import type { ReactNode } from 'react';
import { useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { SECTION_ON_BRIGHT_INK } from '@/constants/sectionColors';
import { CardInkContext } from '@/core/ui/cardInk';
import { Text } from '@/core/ui/Text';

const DESKTOP_PADDING_BREAKPOINT = 768;

export type HeroPanelProps = {
  backgroundColor: string;
  inkColor?: string;
  eyebrow?: string;
  stat?: string | ReactNode;
  caption?: string;
  /** Progress fraction 0..1. Out-of-range values clamp cleanly. */
  progress?: number;
  trackColor?: string;
  fillColor?: string;
  artwork?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
};

function clampFraction(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/**
 * Momentum Mosaic colored hero surface.
 * Uses high-contrast ink and explicit `trackColor` + `fillColor` so progress
 * indicators stay crisp across light and dark themes.
 */
export function HeroPanel({
  backgroundColor,
  inkColor = SECTION_ON_BRIGHT_INK,
  eyebrow,
  stat,
  caption,
  progress,
  trackColor = 'rgba(0, 0, 0, 0.16)',
  fillColor,
  artwork,
  footer,
  children,
  style,
  accessibilityLabel,
  testID,
}: HeroPanelProps) {
  const { width } = useWindowDimensions();
  const isCompact = width < DESKTOP_PADDING_BREAKPOINT;
  const resolvedPadding = isCompact ? 14 : 19;
  const resolvedFill = fillColor ?? inkColor;
  const clampedProgress = progress === undefined ? null : clampFraction(progress);

  const hasMetaBlock = Boolean(eyebrow || stat !== undefined || caption);

  return (
    <CardInkContext.Provider value={inkColor}>
      <View
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        className="gap-3 overflow-hidden rounded-[18px]"
        style={[
          {
            backgroundColor,
            padding: resolvedPadding,
          },
          style,
        ]}
      >
        {hasMetaBlock || artwork ? (
          <View className="flex-row items-center justify-between gap-3">
            {hasMetaBlock ? (
              <View className="min-w-0 flex-1 gap-1">
                {eyebrow ? (
                  <Text
                    variant="caption"
                    className="text-[11px] font-bold uppercase tracking-wider opacity-80"
                    style={{ color: inkColor }}
                  >
                    {eyebrow}
                  </Text>
                ) : null}
                {stat !== undefined ? (
                  typeof stat === 'string' || typeof stat === 'number' ? (
                    <Text
                      variant="metric"
                      style={{ color: inkColor, fontVariant: ['tabular-nums'] }}
                    >
                      {stat}
                    </Text>
                  ) : (
                    stat
                  )
                ) : null}
                {caption ? (
                  <Text variant="bodyMd" className="opacity-90" style={{ color: inkColor }}>
                    {caption}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {artwork ? (
              <View className="shrink-0 items-center justify-center">{artwork}</View>
            ) : null}
          </View>
        ) : null}

        {clampedProgress !== null ? (
          <View
            accessibilityRole="progressbar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={1}
            aria-valuenow={clampedProgress}
            accessibilityValue={{ min: 0, max: 1, now: clampedProgress }}
            className="h-2 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: trackColor }}
          >
            <View
              className="h-full rounded-full"
              style={{
                backgroundColor: resolvedFill,
                width: `${Math.round(clampedProgress * 1000) / 10}%`,
              }}
            />
          </View>
        ) : null}

        {children ? <View className="gap-2">{children}</View> : null}

        {footer ? <View className="mt-1">{footer}</View> : null}
      </View>
    </CardInkContext.Provider>
  );
}
