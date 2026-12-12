import { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type ViewProps,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MODULE_TILES } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import {
  type AppDestination,
  type AppSection,
  type SupportingDestination,
  useAppNavigation,
} from '@/core/providers/navigationContext';
import { ActiveSessionMiniBar } from '@/core/shell/ActiveSessionMiniBar';
import { SupportingHeaderActions } from '@/core/shell/SupportingHeaderActions';
import { BrandMark } from '@/core/ui/artwork';
import { Modal } from '@/core/ui/Modal';
import { SectionErrorBoundary } from '@/core/ui/SectionErrorBoundary';
import { Text } from '@/core/ui/Text';
import { WorkspacePage } from '@/core/ui/layout';
import { useKeyboardFocusRing } from '@/core/ui/useKeyboardFocusRing';
import { useSpaceActivation } from '@/core/ui/useSpaceActivation';
import { spacing } from '@/core/theme/designTokens';
import { useReducedMotion } from '@/core/theme/motion';
import { OverviewScreen } from '@/features/overview/OverviewScreen';
import { TodosScreen } from '@/features/todos/TodosScreen';
import { HabitsScreen } from '@/features/habits/HabitsScreen';
import { PomodoroScreen } from '@/features/pomodoro/PomodoroScreen';
import { usePomodoroCommandBridge } from '@/features/pomodoro/pomodoroCommandBridgeContext';
import { WorkoutScreen } from '@/features/workout/WorkoutScreen';
import { CaloriesScreen } from '@/features/calories/CaloriesScreen';
import { SettingsScreen } from '@/features/settings/SettingsScreen';
import { AssistantSurface } from '@/features/assistant/AssistantSurface';
import { QuickCaptureOverlay } from '@/features/quick-capture/QuickCaptureOverlay';
import { AchievementsScreen } from '@/features/gamification/AchievementsScreen';

type NavItem = {
  name: AppSection;
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
};

type SupportingNavItem = {
  name: SupportingDestination;
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
};

export type ShellNavLayout = 'bar' | 'rail' | 'rail-wide';

// NOTE: `scripts/journey-label-parity.mjs` regex-parses `{ name: '…', label: '…'`
// pairs from `const NAV_ITEMS: NavItem[] = [...]` — keep each entry short on one line.
const NAV_ITEMS: NavItem[] = [
  { name: 'overview', label: 'Today', icon: 'wb-sunny' },
  { name: 'todos', label: 'To Do', icon: 'checklist' },
  { name: 'habits', label: 'Habits', icon: 'autorenew' },
  { name: 'pomodoro', label: 'Focus', icon: 'timer' },
  { name: 'workout', label: 'Workout', icon: 'fitness-center' },
  { name: 'calories', label: 'Nutrition', icon: 'restaurant' },
];

const NAV_ITEM_STYLE: Record<AppSection, { tileColor: string; tileInk: string }> = {
  overview: { tileColor: MODULE_TILES.today.tile, tileInk: MODULE_TILES.today.ink },
  todos: { tileColor: MODULE_TILES.todos.tile, tileInk: MODULE_TILES.todos.ink },
  habits: { tileColor: MODULE_TILES.habits.tile, tileInk: MODULE_TILES.habits.ink },
  pomodoro: { tileColor: MODULE_TILES.focus.tile, tileInk: MODULE_TILES.focus.ink },
  workout: { tileColor: MODULE_TILES.workout.tile, tileInk: MODULE_TILES.workout.ink },
  calories: { tileColor: MODULE_TILES.nutrition.tile, tileInk: MODULE_TILES.nutrition.ink },
};

const SUPPORTING_NAV_ITEMS: SupportingNavItem[] = [
  { name: 'momentum', label: 'Momentum', icon: 'emoji-events' },
  { name: 'assistant', label: 'Assistant', icon: 'auto-awesome' },
  { name: 'settings', label: 'Settings', icon: 'settings' },
];

const NAV_TAB_COUNT = NAV_ITEMS.length;
const LAST_TAB_INDEX = NAV_TAB_COUNT - 1;

function railIndexFor(section: AppSection): number {
  return NAV_ITEMS.findIndex((item) => item.name === section);
}

const SECTION_SCREENS: Record<AppSection, React.ComponentType<{ isActive: boolean }>> = {
  overview: memo(OverviewScreen),
  todos: memo(TodosScreen),
  habits: memo(HabitsScreen),
  pomodoro: memo(PomodoroScreen),
  workout: memo(WorkoutScreen),
  calories: memo(CaloriesScreen),
};

function destinationSurfaceLabel(dest: AppDestination): string {
  const core = NAV_ITEMS.find((item) => item.name === dest);
  if (core) return core.label;
  const sup = SUPPORTING_NAV_ITEMS.find((item) => item.name === dest);
  return sup?.label ?? dest;
}

const sectionTabId = (section: AppSection) => `sh-section-tab-${section}`;
const sectionPanelId = (section: AppDestination) => `sh-section-panel-${section}`;

type TabButtonProps = {
  item: NavItem;
  isFocused: boolean;
  isTabStop: boolean;
  layout: ShellNavLayout;
  controlsId: string;
  onPress: () => void;
  onArrowKey?: (direction: -1 | 1) => AppSection | null;
};

function TabButton({
  item,
  isFocused,
  isTabStop,
  layout: layoutRole,
  controlsId,
  onPress,
  onArrowKey,
}: TabButtonProps) {
  const { tokens } = useAppTheme();
  const focusRing = useKeyboardFocusRing(tokens.ring);
  const isBar = layoutRole === 'bar';
  const isWide = layoutRole === 'rail-wide';
  const railRef = useSpaceActivation({ role: 'tab', onActivate: onPress });
  const arrowKeyRef = useRef(onArrowKey);

  useEffect(() => {
    arrowKeyRef.current = onArrowKey;
  }, [onArrowKey]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = railRef.current as unknown as HTMLElement | null;
    if (!node) return;
    const listener = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const handler = arrowKeyRef.current;
      if (!handler) return;
      event.preventDefault();
      const nextSection = handler(event.key === 'ArrowLeft' ? -1 : 1);
      if (nextSection) document.getElementById(sectionTabId(nextSection))?.focus();
    };
    node.addEventListener('keydown', listener);
    return () => node.removeEventListener('keydown', listener);
  }, [railRef]);

  const { tileColor, tileInk } = NAV_ITEM_STYLE[item.name];

  return (
    <Pressable
      ref={railRef}
      id={sectionTabId(item.name)}
      accessibilityRole="tab"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: isFocused }}
      aria-selected={isFocused}
      aria-controls={controlsId}
      tabIndex={Platform.OS === 'web' ? (isTabStop ? 0 : -1) : undefined}
      focusable
      onPress={onPress}
      onFocus={focusRing.onFocus}
      onBlur={focusRing.onBlur}
      style={[
        isBar
          ? {
              flex: 1,
              minWidth: 44,
              minHeight: 48,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              paddingVertical: 4,
              paddingHorizontal: 2,
              borderRadius: 10,
            }
          : isWide
            ? {
                width: '100%',
                minHeight: 46,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 11,
                paddingHorizontal: 10,
                paddingVertical: 8,
                borderRadius: 11,
                backgroundColor: isFocused ? MODULE_TILES.today.tile : 'transparent',
              }
            : {
                width: '100%',
                minHeight: 46,
                alignItems: 'center',
                justifyContent: 'center',
                paddingVertical: 6,
                borderRadius: 11,
                backgroundColor: isFocused ? MODULE_TILES.today.tile : 'transparent',
              },
        focusRing.focusRingStyle,
      ]}
    >
      <View
        style={{
          width: isBar ? 34 : 30,
          height: isBar ? 28 : 30,
          borderRadius: 8,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: isBar ? (isFocused ? tileColor : 'transparent') : tileColor,
        }}
      >
        <MaterialIcons
          name={item.icon}
          size={isBar ? 19 : 17}
          color={isBar ? (isFocused ? tileInk : tokens.textMuted) : tileInk}
        />
      </View>

      {isWide ? (
        <>
          <Text
            variant="label"
            style={{
              flex: 1,
              fontSize: 13,
              fontWeight: isFocused ? '800' : '600',
              color: isFocused ? '#302B22' : tokens.text,
            }}
            numberOfLines={1}
          >
            {item.label}
          </Text>
          {isFocused ? (
            <View
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: '#8E631C',
              }}
            />
          ) : null}
        </>
      ) : isBar ? (
        <Text
          variant="caption"
          style={{
            fontSize: 10,
            lineHeight: 12,
            fontWeight: isFocused ? '800' : '600',
            color: isFocused ? tokens.text : tokens.textMuted,
            textAlign: 'center',
          }}
          numberOfLines={1}
        >
          {item.label}
        </Text>
      ) : null}
    </Pressable>
  );
}

function SupportingRailButton({
  item,
  isFocused,
  isWide,
  onPress,
}: {
  item: SupportingNavItem;
  isFocused: boolean;
  isWide: boolean;
  onPress: () => void;
}) {
  const { tokens } = useAppTheme();
  const focusRing = useKeyboardFocusRing(tokens.ring);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: isFocused }}
      onPress={onPress}
      onFocus={focusRing.onFocus}
      onBlur={focusRing.onBlur}
      style={[
        {
          width: '100%',
          minHeight: 44,
          flexDirection: isWide ? 'row' : 'column',
          alignItems: 'center',
          justifyContent: isWide ? 'flex-start' : 'center',
          gap: isWide ? 11 : 0,
          paddingHorizontal: isWide ? 10 : 6,
          paddingVertical: 8,
          borderRadius: 10,
          backgroundColor: isFocused ? tokens.surfaceElevated : 'transparent',
        },
        focusRing.focusRingStyle,
      ]}
    >
      <MaterialIcons
        name={item.icon}
        size={19}
        color={isFocused ? tokens.text : tokens.textMuted}
      />
      {isWide ? (
        <Text
          variant="label"
          style={{
            fontSize: 13,
            fontWeight: isFocused ? '800' : '600',
            color: isFocused ? tokens.text : tokens.textMuted,
          }}
          numberOfLines={1}
        >
          {item.label}
        </Text>
      ) : null}
    </Pressable>
  );
}

/**
 * Unified Reanimated v4 destination container. Keeps visited pages mounted for
 * instant switching and scroll preservation, while marking inactive subtrees
 * `inert` on web for clean keyboard focus order.
 */
function DestinationPanel({
  children,
  isActive,
  destination,
  isCore,
  ...rest
}: {
  isActive: boolean;
  children: React.ReactNode;
  destination: AppDestination;
  isCore: boolean;
} & ViewProps) {
  const reducedMotion = useReducedMotion();
  const opacitySV = useSharedValue(isActive ? 1 : 0);
  const containerRef = useRef<View>(null);

  useEffect(() => {
    if (reducedMotion) {
      opacitySV.value = isActive ? 1 : 0;
      return;
    }
    opacitySV.value = withTiming(isActive ? 1 : 0, { duration: 150 });
  }, [isActive, opacitySV, reducedMotion]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = containerRef.current as unknown as HTMLElement | null;
    if (!node || typeof node.setAttribute !== 'function') return;
    if (isActive) node.removeAttribute('inert');
    else node.setAttribute('inert', '');
  }, [isActive]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacitySV.value,
  }));

  return (
    <Animated.View
      ref={containerRef}
      {...rest}
      id={sectionPanelId(destination)}
      role={isCore ? 'tabpanel' : 'region'}
      aria-labelledby={isCore ? sectionTabId(destination as AppSection) : undefined}
      aria-hidden={!isActive}
      style={[
        StyleSheet.absoluteFill,
        animatedStyle,
        {
          pointerEvents: isActive ? 'auto' : 'none',
          zIndex: isActive ? 1 : 0,
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export default function Index() {
  const { tokens } = useAppTheme();
  const {
    activeSection,
    activeDestination,
    mountedDestinations,
    setActiveSection,
    setActiveDestination,
    closeSettings,
    isQuickCaptureOpen,
    openQuickCapture,
    closeQuickCapture,
    openSettings,
    openAssistant,
    closeAssistant,
  } = useAppNavigation();
  const { width: screenWidth } = useWindowDimensions();
  const { requestFocusSession } = usePomodoroCommandBridge();
  const { top: safeAreaTop, bottom: safeAreaBottom } = useSafeAreaInsets();

  const assistantExecutionContext = useMemo(
    () => ({
      startFocusSession: async (durationMinutes: number) => {
        if (activeDestination !== 'pomodoro') {
          setActiveDestination('pomodoro');
        }
        return requestFocusSession(durationMinutes);
      },
    }),
    [activeDestination, requestFocusSession, setActiveDestination],
  );

  // Momentum Mosaic 3-tier breakpoints:
  // <650px mobile bottom bar | 650–1023px 68px icon rail | >=1024px 220px sidebar
  const isMobile = screenWidth < 650;
  const isWideSidebar = screenWidth >= 1024;
  const useSideRail = !isMobile;

  const currentCoreIndex = useMemo(() => railIndexFor(activeSection), [activeSection]);
  const isDeadZone = useSharedValue(false);
  const tabIndex = useSharedValue(Math.max(currentCoreIndex, 0));
  const screenWidthSV = useSharedValue(screenWidth);

  useEffect(() => {
    if (currentCoreIndex >= 0) tabIndex.value = currentCoreIndex;
  }, [currentCoreIndex, tabIndex]);

  useEffect(() => {
    screenWidthSV.value = screenWidth;
  }, [screenWidth, screenWidthSV]);

  const navigateToIndex = useCallback(
    (index: number) => {
      if (index < 0 || index >= NAV_TAB_COUNT) return;
      tabIndex.value = index;
      setActiveSection(NAV_ITEMS[index].name);
    },
    [setActiveSection, tabIndex],
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-32, 32])
        .onStart((event) => {
          'worklet';
          const w = screenWidthSV.value;
          isDeadZone.value = event.absoluteX < 40 || event.absoluteX > w - 40;
        })
        .onEnd((event) => {
          'worklet';
          const w = screenWidthSV.value;
          const idx = tabIndex.value;
          const tx = event.translationX;
          const vx = event.velocityX;

          if (!isDeadZone.value) {
            if ((tx > w / 3 || vx > 500) && idx > 0) {
              runOnJS(navigateToIndex)(idx - 1);
            } else if ((tx < -w / 3 || vx < -500) && idx < LAST_TAB_INDEX) {
              runOnJS(navigateToIndex)(idx + 1);
            }
          }
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [navigateToIndex],
  );

  function buildCoreTab(item: NavItem, layoutRole: ShellNavLayout) {
    const isFocused = activeDestination === item.name;
    const isTabStop =
      isFocused || (activeDestination !== activeSection && item.name === activeSection);
    return (
      <TabButton
        key={item.name}
        item={item}
        isFocused={isFocused}
        isTabStop={isTabStop}
        layout={layoutRole}
        controlsId={sectionPanelId(item.name)}
        onPress={() => setActiveSection(item.name)}
        onArrowKey={(direction) => {
          const index = railIndexFor(item.name);
          if (index < 0) return null;
          const nextIndex = (index + direction + NAV_TAB_COUNT) % NAV_TAB_COUNT;
          navigateToIndex(nextIndex);
          return NAV_ITEMS[nextIndex].name;
        }}
      />
    );
  }

  const railLayout: ShellNavLayout = isWideSidebar ? 'rail-wide' : 'rail';

  return (
    <View
      className="flex-1"
      style={{
        flex: 1,
        flexDirection: useSideRail ? 'row' : 'column',
        backgroundColor: tokens.background,
        paddingTop: safeAreaTop,
      }}
    >
      {/* Desktop (>=1024px) 220px sidebar / Tablet (650–1023px) 68px icon rail */}
      {useSideRail ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          style={{
            width: isWideSidebar ? 220 : 68,
            flexGrow: 0,
            flexShrink: 0,
            backgroundColor: tokens.tabRail,
            borderRightWidth: 1,
            borderRightColor: tokens.tabRailBorder,
          }}
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: isWideSidebar ? 14 : 8,
            paddingTop: 22,
            paddingBottom: 16,
            gap: 20,
          }}
        >
          {/* Momentum Mosaic Brand Mark */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Super Habits — Today"
            onPress={() => setActiveDestination('overview')}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: isWideSidebar ? 'flex-start' : 'center',
              gap: 10,
              paddingHorizontal: isWideSidebar ? 6 : 0,
            }}
          >
            <BrandMark size={34} />
            {isWideSidebar ? (
              <Text
                variant="titleMd"
                style={{
                  color: tokens.text,
                  fontSize: 16,
                  lineHeight: 18,
                  fontWeight: '900',
                  letterSpacing: -0.5,
                }}
              >
                {'super\nhabits.'}
              </Text>
            ) : null}
          </Pressable>

          {/* WORKSPACE (6 Core Modules) */}
          <View style={{ gap: 4 }}>
            {isWideSidebar ? (
              <Text
                variant="caption"
                style={{
                  fontSize: 10,
                  fontWeight: '800',
                  letterSpacing: 1.2,
                  textTransform: 'uppercase',
                  color: tokens.textMuted,
                  paddingHorizontal: 10,
                  marginBottom: 4,
                }}
              >
                Workspace
              </Text>
            ) : null}
            <View accessibilityLabel="Section tabs" accessibilityRole="tablist" style={{ gap: 3 }}>
              {NAV_ITEMS.map((item) => buildCoreTab(item, railLayout))}
            </View>
          </View>

          {/* PERSONAL (3 Dedicated Supporting Pages) */}
          <View style={{ gap: 4 }}>
            {isWideSidebar ? (
              <Text
                variant="caption"
                style={{
                  fontSize: 10,
                  fontWeight: '800',
                  letterSpacing: 1.2,
                  textTransform: 'uppercase',
                  color: tokens.textMuted,
                  paddingHorizontal: 10,
                  marginBottom: 4,
                }}
              >
                Personal
              </Text>
            ) : null}
            <View style={{ gap: 3 }}>
              {SUPPORTING_NAV_ITEMS.map((item) => (
                <SupportingRailButton
                  key={item.name}
                  item={item}
                  isFocused={activeDestination === item.name}
                  isWide={isWideSidebar}
                  onPress={() => setActiveDestination(item.name)}
                />
              ))}
            </View>
          </View>

          <View
            style={{ paddingHorizontal: isWideSidebar ? 6 : 2, paddingTop: 12, paddingBottom: 8 }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Quick capture"
              onPress={openQuickCapture}
              style={{
                minHeight: 44,
                borderRadius: 11,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                backgroundColor: tokens.button,
                paddingHorizontal: isWideSidebar ? 12 : 0,
              }}
            >
              <MaterialIcons name="add" size={18} color={tokens.buttonText} />
              {isWideSidebar ? (
                <Text
                  variant="label"
                  style={{ fontSize: 13, fontWeight: '800', color: tokens.buttonText }}
                >
                  Quick add
                </Text>
              ) : null}
            </Pressable>
          </View>

          {/* Local-first indicator footer */}
          {isWideSidebar ? (
            <View
              style={{
                marginTop: 'auto',
                borderTopWidth: 1,
                borderTopColor: tokens.border,
                paddingTop: 14,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingHorizontal: 8,
              }}
            >
              <View
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 4,
                  backgroundColor: '#84B65C',
                }}
              />
              <Text variant="caption" style={{ fontSize: 11, color: tokens.textMuted }}>
                Local-first · SQLite
              </Text>
            </View>
          ) : null}
        </ScrollView>
      ) : null}

      {/* Main workspace column + docked persistent mini-session slot */}
      <View style={{ flex: 1, minWidth: 0, backgroundColor: tokens.background }}>
        <GestureDetector gesture={pan}>
          <View style={{ flex: 1, minHeight: 0 }}>
            {/* 6 Core Module Pages */}
            {(Object.keys(SECTION_SCREENS) as AppSection[]).map((section) => {
              const ScreenComponent = SECTION_SCREENS[section];
              const isActive = activeDestination === section;
              const isMounted = mountedDestinations[section] || isActive;
              return (
                <DestinationPanel key={section} destination={section} isActive={isActive} isCore>
                  <SectionErrorBoundary
                    label={destinationSurfaceLabel(section)}
                    onOpenSettings={() => openSettings()}
                  >
                    {isMounted ? <ScreenComponent isActive={isActive} /> : null}
                  </SectionErrorBoundary>
                </DestinationPanel>
              );
            })}

            {/* Dedicated Supporting Page 1: Momentum */}
            <DestinationPanel
              destination="momentum"
              isActive={activeDestination === 'momentum'}
              isCore={false}
            >
              <SectionErrorBoundary label="Momentum" onOpenSettings={() => openSettings()}>
                {mountedDestinations.momentum || activeDestination === 'momentum' ? (
                  <WorkspacePage
                    destination="momentum"
                    moduleTag="PERSONAL / PROGRESS"
                    moduleAccentColor={MODULE_TILES.momentum.tile}
                    title="Momentum"
                    subtitle="See what small steps can become."
                    supportingActions={<SupportingHeaderActions />}
                  >
                    <AchievementsScreen />
                  </WorkspacePage>
                ) : null}
              </SectionErrorBoundary>
            </DestinationPanel>

            {/* Dedicated Supporting Page 2: AI Assistant */}
            <DestinationPanel
              destination="assistant"
              isActive={activeDestination === 'assistant'}
              isCore={false}
            >
              <SectionErrorBoundary label="Assistant" onOpenSettings={() => openSettings()}>
                {mountedDestinations.assistant || activeDestination === 'assistant' ? (
                  <View style={{ flex: 1, backgroundColor: tokens.background }}>
                    <AssistantSurface
                      inline
                      visible={activeDestination === 'assistant'}
                      onRequestClose={closeAssistant}
                      onOpenSettings={openSettings}
                      executionContext={assistantExecutionContext}
                    />
                  </View>
                ) : null}
              </SectionErrorBoundary>
            </DestinationPanel>

            {/* Dedicated Supporting Page 3: Settings */}
            <DestinationPanel
              destination="settings"
              isActive={activeDestination === 'settings'}
              isCore={false}
            >
              <SectionErrorBoundary label="Settings" onDismiss={closeSettings}>
                {mountedDestinations.settings || activeDestination === 'settings' ? (
                  <ScrollView
                    style={{ flex: 1, backgroundColor: tokens.background }}
                    contentContainerStyle={{
                      maxWidth: 1160,
                      width: '100%',
                      alignSelf: 'center',
                      paddingHorizontal: isMobile ? 14 : 28,
                      paddingTop: 18,
                      paddingBottom: 40,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: 16,
                      }}
                    >
                      <View>
                        <Text
                          variant="caption"
                          style={{
                            fontSize: 10,
                            fontWeight: '800',
                            letterSpacing: 1.2,
                            textTransform: 'uppercase',
                            color: tokens.textMuted,
                          }}
                        >
                          Personal / Settings
                        </Text>
                        <Text variant="display" style={{ color: tokens.text, marginTop: 2 }}>
                          Settings
                        </Text>
                      </View>
                      {isMobile ? <SupportingHeaderActions /> : null}
                    </View>
                    <SettingsScreen
                      visible={activeDestination === 'settings'}
                      onRequestClose={closeSettings}
                      onOpenAssistant={openAssistant}
                    />
                  </ScrollView>
                ) : null}
              </SectionErrorBoundary>
            </DestinationPanel>
          </View>
        </GestureDetector>

        {/* Persistent Active Mini-Session Bar (Focus / Workout) */}
        <View style={{ paddingHorizontal: isMobile ? 10 : 22, paddingBottom: 8 }}>
          <ActiveSessionMiniBar />
        </View>

        {/* Mobile (<650px): Clean 6-item persistent bottom navigation bar (NO 7th FAB) */}
        {isMobile ? (
          <View
            accessibilityLabel="Section tabs"
            accessibilityRole="tablist"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: tokens.surface,
              borderTopWidth: 1,
              borderTopColor: tokens.border,
              paddingHorizontal: spacing.xs,
              paddingTop: 6,
              paddingBottom: Math.max(safeAreaBottom, 6),
            }}
          >
            {NAV_ITEMS.map((item) => buildCoreTab(item, 'bar'))}
          </View>
        ) : null}
      </View>

      {/* Contextual Action Sheet: Quick Add (strictly contextual, never a full module) */}
      <Modal
        visible={isQuickCaptureOpen}
        onClose={closeQuickCapture}
        title="Quick add"
        scroll
        modalLayout="bottom-sheet"
      >
        <SectionErrorBoundary label="Quick add" onDismiss={closeQuickCapture}>
          <QuickCaptureOverlay />
        </SectionErrorBoundary>
      </Modal>
    </View>
  );
}
