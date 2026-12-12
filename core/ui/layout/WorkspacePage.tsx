import {
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  Platform,
  SafeAreaView,
  ScrollView,
  useWindowDimensions,
  View,
  type RefreshControlProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppNavigation, type AppDestination } from '@/core/providers/navigationContext';
import { useAppTheme } from '@/core/providers/themeContext';
import { spacing } from '@/core/theme/designTokens';
import { useReducedMotion } from '@/core/theme/motion';
import { Text } from '@/core/ui/Text';

const WORKSPACE_MAX_WIDTH = 1160;
const TABLET_BREAKPOINT = 768;
const DESKTOP_BREAKPOINT = 1024;
const ANDROID_NAVIGATION_FALLBACK = 48;

export type WorkspacePageProps = {
  scrollRef?: RefObject<ScrollView | null>;
  /** Optional destination key for reselect scroll-to-top registration. */
  destination?: AppDestination;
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
  /**
   * Constrain the page height strictly to the viewport (flex: 1, minHeight: 0,
   * overflow: 'hidden') so virtualized inner lists (e.g. FlashList) measure a
   * bounded viewport height on web.
   */
  constrainViewport?: boolean;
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
  destination,
  title,
  subtitle,
  moduleTag,
  moduleAccentColor,
  headerActions,
  headerRightExtra,
  supportingActions,
  children,
  scroll = true,
  constrainViewport = false,
  contentPaddingBottom,
  refreshControl,
  contentContainerStyle,
  testID,
}: WorkspacePageProps) {
  const { width } = useWindowDimensions();
  const { tokens } = useAppTheme();
  const { activeDestination, registerScrollTarget } = useAppNavigation();
  const reducedMotion = useReducedMotion();
  const { bottom: safeAreaBottom } = useSafeAreaInsets();
  const internalScrollRef = useRef<ScrollView | null>(null);
  const resolvedScrollRef = scrollRef ?? internalScrollRef;
  const [mountedDestination] = useState<AppDestination>(() => destination ?? activeDestination);
  const scrollTargetDestination = destination ?? mountedDestination;

  useEffect(() => {
    if (!scroll) return;
    return registerScrollTarget(scrollTargetDestination, () => {
      resolvedScrollRef.current?.scrollTo({ y: 0, animated: !reducedMotion });
    });
  }, [registerScrollTarget, reducedMotion, resolvedScrollRef, scroll, scrollTargetDestination]);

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

  const isCompactHeader = width < 520;
  const headerBlock = hasHeader ? (
    <View className="mb-4 gap-2.5">
      <View
        className={
          isCompactHeader ? 'flex-col gap-2.5' : 'flex-row items-start justify-between gap-3'
        }
      >
        <View className={isCompactHeader ? 'w-full gap-1' : 'min-w-0 flex-1 gap-1'}>
          {moduleTag ? (
            <View
              className="mb-1 flex-row items-center gap-1.5 self-start rounded-full border px-2.5 py-1"
              style={{
                backgroundColor: tokens.surfaceElevated,
                borderColor: tokens.border,
              }}
            >
              <View className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: dotColor }} />
              <Text
                variant="caption"
                tone="muted"
                className="text-[11px] font-bold uppercase tracking-wider"
                numberOfLines={1}
              >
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
            <Text variant="caption" tone="muted" className="mt-0.5">
              {subtitle}
            </Text>
          ) : null}
        </View>

        {headerActions || headerRightExtra ? (
          <View
            className={
              isCompactHeader
                ? 'flex-row flex-wrap items-center gap-2'
                : 'shrink-0 flex-row items-center gap-2 pt-0.5'
            }
          >
            {headerActions}
            {headerRightExtra}
          </View>
        ) : null}
      </View>

      {showSupportingInHeader ? (
        <View className="flex-row flex-wrap items-center gap-2">{supportingActions}</View>
      ) : null}
    </View>
  ) : null;

  const innerContent = (
    <View className="w-full self-center" style={{ maxWidth: WORKSPACE_MAX_WIDTH }}>
      {headerBlock}
      {children}
    </View>
  );

  return (
    <SafeAreaView
      testID={testID}
      className="flex-1"
      style={
        constrainViewport
          ? { flex: 1, minHeight: 0, overflow: 'hidden', backgroundColor: tokens.background }
          : scroll
            ? { flex: 1, backgroundColor: tokens.background }
            : { backgroundColor: tokens.background }
      }
    >
      {scroll ? (
        <ScrollView
          ref={resolvedScrollRef}
          className="flex-1 bg-transparent"
          style={{ flex: 1, backgroundColor: 'transparent' }}
          contentContainerStyle={[
            {
              flexGrow: 1,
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
          className={constrainViewport ? 'min-h-0 flex-1 overflow-hidden' : 'flex-1'}
          style={[
            constrainViewport ? { flex: 1, minHeight: 0, overflow: 'hidden' } : null,
            {
              paddingHorizontal: horizontalPadding,
              paddingTop: isNarrow ? spacing.md : spacing.lg,
              paddingBottom: resolvedPaddingBottom,
            },
            contentContainerStyle,
          ]}
        >
          <View
            className={
              constrainViewport
                ? 'min-h-0 w-full flex-1 overflow-hidden self-center'
                : 'w-full flex-1 self-center'
            }
            style={[
              constrainViewport ? { flex: 1, minHeight: 0, overflow: 'hidden' } : null,
              { maxWidth: WORKSPACE_MAX_WIDTH },
            ]}
          >
            {headerBlock}
            {children}
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}
