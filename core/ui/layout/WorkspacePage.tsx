import type { ReactElement, ReactNode, RefObject } from 'react';
import {
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type RefreshControlProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/core/providers/themeContext';
import { radius, spacing } from '@/core/theme/designTokens';
import { Text } from '@/core/ui/Text';

const WORKSPACE_MAX_WIDTH = 1160;
const TABLET_BREAKPOINT = 768;
const DESKTOP_BREAKPOINT = 1024;
const ANDROID_NAVIGATION_FALLBACK = 48;

export type WorkspacePageProps = {
  scrollRef?: RefObject<ScrollView | null>;
  title?: string;
  subtitle?: string;
  moduleTag?: string;
  moduleAccentColor?: string;
  headerActions?: ReactNode;
  headerRightExtra?: ReactNode;
  /** Rendered cleanly in the page header on narrow viewports (<1024px). */
  supportingActions?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  contentPaddingBottom?: number;
  refreshControl?: ReactElement<RefreshControlProps>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  testID?: string;
};

function resolveHorizontalPadding(width: number): number {
  if (width >= DESKTOP_BREAKPOINT) return 28;
  if (width >= TABLET_BREAKPOINT) return 22;
  return 14;
}

export function WorkspacePage({
  scrollRef,
  title,
  subtitle,
  moduleTag,
  moduleAccentColor,
  headerActions,
  headerRightExtra,
  supportingActions,
  children,
  scroll = true,
  contentPaddingBottom,
  refreshControl,
  contentContainerStyle,
  testID,
}: WorkspacePageProps) {
  const { width } = useWindowDimensions();
  const { tokens } = useAppTheme();
  const { bottom: safeAreaBottom } = useSafeAreaInsets();

  const isNarrow = width < DESKTOP_BREAKPOINT;
  const horizontalPadding = resolveHorizontalPadding(width);
  const effectiveBottomInset =
    Platform.OS === 'android'
      ? Math.max(safeAreaBottom, ANDROID_NAVIGATION_FALLBACK)
      : safeAreaBottom;
  const resolvedPaddingBottom =
    contentPaddingBottom ?? (isNarrow ? 120 + effectiveBottomInset : 44 + effectiveBottomInset);

  const showSupportingInHeader = isNarrow && Boolean(supportingActions);
  const hasHeader = Boolean(
    title || subtitle || moduleTag || headerActions || headerRightExtra || showSupportingInHeader,
  );
  const dotColor = moduleAccentColor ?? tokens.accent;

  const headerBlock = hasHeader ? (
    <View style={styles.header}>
      <View style={styles.headerTopRow}>
        <View style={styles.headerTitleGroup}>
          {moduleTag ? (
            <View
              style={[
                styles.moduleTagPill,
                {
                  backgroundColor: tokens.surfaceElevated,
                  borderColor: tokens.border,
                },
              ]}
            >
              <View style={[styles.moduleTagDot, { backgroundColor: dotColor }]} />
              <Text variant="caption" tone="muted" style={styles.moduleTagText} numberOfLines={1}>
                {moduleTag}
              </Text>
            </View>
          ) : null}
          {title ? (
            <Text variant="titleLg" style={{ color: tokens.text }}>
              {title}
            </Text>
          ) : null}
          {subtitle ? (
            <Text variant="caption" tone="muted" style={styles.subtitle}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {headerActions || headerRightExtra ? (
          <View style={styles.headerRightCluster}>
            {headerActions}
            {headerRightExtra}
          </View>
        ) : null}
      </View>

      {showSupportingInHeader ? (
        <View style={styles.supportingRow}>{supportingActions}</View>
      ) : null}
    </View>
  ) : null;

  const innerContent = (
    <View style={styles.contentShell}>
      {headerBlock}
      {children}
    </View>
  );

  return (
    <SafeAreaView testID={testID} style={[styles.root, { backgroundColor: tokens.background }]}>
      {scroll ? (
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingHorizontal: horizontalPadding,
              paddingTop: isNarrow ? spacing.md : spacing.lg,
              paddingBottom: resolvedPaddingBottom,
            },
            contentContainerStyle,
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'web' ? 'none' : 'on-drag'}
          nestedScrollEnabled
          scrollEnabled
          refreshControl={refreshControl}
        >
          {innerContent}
        </ScrollView>
      ) : (
        <View
          style={[
            styles.nonScrollBody,
            {
              paddingHorizontal: horizontalPadding,
              paddingTop: isNarrow ? spacing.md : spacing.lg,
              paddingBottom: resolvedPaddingBottom,
            },
            contentContainerStyle,
          ]}
        >
          <View style={styles.contentShellFill}>
            {headerBlock}
            {children}
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollContent: {
    flexGrow: 1,
  },
  nonScrollBody: {
    flex: 1,
  },
  contentShell: {
    width: '100%',
    maxWidth: WORKSPACE_MAX_WIDTH,
    alignSelf: 'center',
  },
  contentShellFill: {
    flex: 1,
    width: '100%',
    maxWidth: WORKSPACE_MAX_WIDTH,
    alignSelf: 'center',
  },
  header: {
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  headerTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  headerTitleGroup: {
    flex: 1,
    minWidth: 0,
  },
  moduleTagPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.full,
    borderWidth: 1,
    marginBottom: 6,
  },
  moduleTagDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
  },
  moduleTagText: {
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  subtitle: {
    marginTop: 2,
  },
  headerRightCluster: {
    flexShrink: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  supportingRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: 2,
  },
});
