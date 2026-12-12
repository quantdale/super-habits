import type { ReactNode } from 'react';
import {
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SECTION_ON_BRIGHT_INK } from '@/constants/sectionColors';
import { radius, spacing } from '@/core/theme/designTokens';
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
        style={[
          styles.container,
          {
            backgroundColor,
            padding: resolvedPadding,
          },
          style,
        ]}
      >
        {hasMetaBlock || artwork ? (
          <View style={styles.topRow}>
            {hasMetaBlock ? (
              <View style={styles.metaColumn}>
                {eyebrow ? (
                  <Text variant="caption" style={[styles.eyebrow, { color: inkColor }]}>
                    {eyebrow}
                  </Text>
                ) : null}
                {stat !== undefined ? (
                  typeof stat === 'string' || typeof stat === 'number' ? (
                    <Text variant="metric" style={[styles.statText, { color: inkColor }]}>
                      {stat}
                    </Text>
                  ) : (
                    stat
                  )
                ) : null}
                {caption ? (
                  <Text variant="bodyMd" style={[styles.caption, { color: inkColor }]}>
                    {caption}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {artwork ? <View style={styles.artworkSlot}>{artwork}</View> : null}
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
            style={[styles.progressTrack, { backgroundColor: trackColor }]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: resolvedFill,
                  width: `${Math.round(clampedProgress * 1000) / 10}%`,
                },
              ]}
            />
          </View>
        ) : null}

        {children ? <View style={styles.childrenSlot}>{children}</View> : null}

        {footer ? <View style={styles.footerSlot}>{footer}</View> : null}
      </View>
    </CardInkContext.Provider>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 18,
    overflow: 'hidden',
    gap: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  metaColumn: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  eyebrow: {
    opacity: 0.78,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  statText: {
    fontVariant: ['tabular-nums'],
  },
  caption: {
    opacity: 0.85,
  },
  artworkSlot: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 8,
    borderRadius: radius.full,
    overflow: 'hidden',
    width: '100%',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  childrenSlot: {
    width: '100%',
  },
  footerSlot: {
    width: '100%',
    paddingTop: 2,
  },
});
