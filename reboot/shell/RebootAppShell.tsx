import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import {
  STUDIO_LAYOUT,
  STUDIO_RADIUS,
  STUDIO_TYPE,
  WORLD_ORDER,
  WORLD_PALETTES,
  useWorldTheme,
  fieldStyle,
} from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootSession } from '@/reboot/store/useRebootSession';
import { STUDIO_ART } from '@/reboot/assets';
import { plainName } from '@/reboot/nutrition/mealLogging';
import {
  FilterChip,
  KickerLabel,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import { V2DialogHeader, V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { pressedProps } from '@/reboot/components/pressedProps';
import { STUDIO_HEADING_ID } from '@/reboot/components/rowFocus';
import { STUDIO_NAV_ITEMS, type NavItem } from '@/reboot/shell/navItems';
import { useShortWindow } from '@/reboot/shell/useShortWindow';
import { useAppNavigation, type AppDestination } from '@/core/providers/navigationContext';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import { ConnectivityIndicator } from '@/core/ui/ConnectivityIndicator';
import { useTextScale, useTightText } from '@/core/ui/useTextScale';
import { SectionErrorBoundary } from '@/core/ui/SectionErrorBoundary';
import { useAndroidKeyboardHeight } from '@/core/ui/useAndroidKeyboardHeight';
import { SettingsScreen } from '@/features/settings/SettingsScreen';
import type { Todo } from '@/core/db/types';
import { SanctuaryHome } from '@/reboot/screens/SanctuaryHome';
import { HabitGardenScreen } from '@/reboot/screens/HabitGardenScreen';
import { QuestBoardScreen } from '@/reboot/screens/QuestBoardScreen';
import { FocusObservatoryScreen } from '@/reboot/screens/FocusObservatoryScreen';
import { EnergyArenaScreen } from '@/reboot/screens/EnergyArenaScreen';
import { WorkoutSession } from '@/reboot/workout/WorkoutSession';
import { FlavorKitchenScreen } from '@/reboot/screens/FlavorKitchenScreen';
import { TrophyVaultScreen } from '@/reboot/screens/TrophyVaultScreen';

const INVALID_CALORIES = 'Enter a valid calorie amount between 1 and 10,000 kcal.';

export function RebootAppShell() {
  const { palette, themeId, setThemeId } = useWorldTheme();
  const { soundEnabled, setSoundEnabled, reduceMotion, playSound, triggerBurst, showError } =
    useRebootFX();
  const data = useRebootData();
  const session = useRebootSession();
  const {
    activeDestination,
    activeStudio: displayedSection,
    registerScrollTarget,
    isQuickCaptureOpen: quickAddOpen,
    shellSheet,
    openShellSheet,
    closeShellSheet,
    openQuickCapture,
    closeQuickCapture,
    setActiveDestination,
    openSettings,
    closeSettings: handleCloseSettings,
  } = useAppNavigation();
  // An initial failed read has no trustworthy empty state. A later refresh
  // failure must leave previously loaded work (and unsaved forms) mounted.
  const [hasLoaded, setHasLoaded] = useState(false);
  if (!hasLoaded && !data.loading && !data.loadError) setHasLoaded(true);
  const { width } = useWindowDimensions();
  const textScale = useTextScale();
  const tight = useTightText();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useAndroidKeyboardHeight();
  const isDesktop = width >= STUDIO_LAYOUT.railBreakpoint;
  const settingsOpen = activeDestination === 'settings' || activeDestination === 'assistant';
  // In a short window the header scrolls away with the studio, so this page scrolls instead.
  const short = useShortWindow() && !isDesktop;
  const pageRef = useRef<View>(null);
  const canvas = useRef<ScrollView>(null);
  useEffect(
    () =>
      registerScrollTarget(displayedSection, () => {
        canvas.current?.scrollTo({ y: 0, animated: !reduceMotion });
        if (short) (pageRef.current as unknown as HTMLElement | null)?.scrollTo({ top: 0 });
      }),
    [displayedSection, reduceMotion, registerScrollTarget, short],
  );
  // The header scrolls with the studio and stays mounted, so its focused button keeps focus.
  useLayoutEffect(() => {
    canvas.current?.scrollTo({ y: 0, animated: false });
    if (short) (pageRef.current as unknown as HTMLElement | null)?.scrollTo({ top: 0 });
  }, [displayedSection, short]);
  // The dock floats over the studio, except where the window is too small to spare the room.
  const floatingDock = !isDesktop && !short && !tight;
  const [dockHeight, setDockHeight] = useState(68);

  // A running workout takes the studio's place, without the title bar and the dock.
  const inWorkout =
    displayedSection === 'workout' &&
    (session.workoutSummary !== null || (session.activeRoutine !== null && session.workoutOpen));

  // Browser Back dismisses Settings without invoking its Close button.
  const { refreshAll } = data;
  const wasSettingsOpen = useRef(false);
  useEffect(() => {
    if (wasSettingsOpen.current && !settingsOpen) void refreshAll();
    wasSettingsOpen.current = settingsOpen;
  }, [settingsOpen, refreshAll]);

  // Each dialog returns focus to its own opener. When that is gone (Themes ->
  // Settings) or never existed (a direct link), fall back to the control that
  // opened the first overlay, then to the current studio's tab.
  const overlayOpen = settingsOpen || shellSheet !== null;
  const overlayOpener = useRef<Element | null>(null);
  const fallbackTabId = useRef<AppDestination>(displayedSection);
  useEffect(() => {
    fallbackTabId.current =
      !isDesktop && displayedSection === 'momentum' ? 'overview' : displayedSection;
  }, [isDesktop, displayedSection]);
  useEffect(() => {
    if (Platform.OS !== 'web' || !overlayOpen) return undefined;
    overlayOpener.current = document.activeElement;
    const restoreFocus = (framesLeft: number) => {
      requestAnimationFrame(() => {
        // The dialog leaves the page a frame or two after it closes.
        if (document.querySelector('[aria-modal="true"]')) {
          if (framesLeft > 0) restoreFocus(framesLeft - 1);
          return;
        }
        if (document.activeElement !== document.body) return;
        const opener = overlayOpener.current;
        if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected) {
          opener.focus();
        } else {
          document.getElementById(`sh-section-tab-${fallbackTabId.current}`)?.focus();
        }
      });
    };
    return () => restoreFocus(10);
  }, [overlayOpen]);

  const onSelectSection = (dest: AppDestination) => {
    playSound('tap');
    setActiveDestination(dest);
  };

  const [quickMode, setQuickMode] = useState<'task' | 'habit' | 'meal'>('task');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickCalories, setQuickCalories] = useState('');
  const [quickMealType, setQuickMealType] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>(
    'lunch',
  );
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickSaving, setQuickSaving] = useState(false);
  const quickSavingRef = useRef(false);
  const quickCaloriesInput = useRef<TextInput>(null);
  const caloriesInvalid = quickError === INVALID_CALORIES;

  const handleLaunchFocus = (todo?: Todo | null) => {
    // The generic button advertises the saved default, so start exactly that.
    void session.dispatchFocus(
      todo ? { kind: 'task', todo } : { kind: 'start', minutes: data.pomodoroDefaultMinutes },
    );
    setActiveDestination('pomodoro');
  };

  const openQuickAdd = React.useCallback(() => {
    setQuickError(null);
    openQuickCapture();
  }, [openQuickCapture]);

  const closeQuickAdd = React.useCallback(() => {
    if (!quickSavingRef.current) closeQuickCapture();
  }, [closeQuickCapture]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      if (event.repeat || event.isComposing) return;
      if (quickAddOpen) closeQuickAdd();
      else if (!document.querySelector('[aria-modal="true"]')) openQuickAdd();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [quickAddOpen, openQuickAdd, closeQuickAdd]);

  // Crisp entrance on studio switch (honors reduced motion — S05)
  const [contentFade] = useState(() => new Animated.Value(1));
  const [contentShift] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) {
      contentFade.setValue(1);
      contentShift.setValue(0);
      return undefined;
    }
    contentFade.setValue(0.85);
    contentShift.setValue(4);
    const transition = Animated.parallel([
      Animated.timing(contentFade, {
        toValue: 1,
        duration: 70,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(contentShift, {
        toValue: 0,
        duration: 70,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]);
    transition.start();
    return () => transition.stop();
  }, [displayedSection, contentFade, contentShift, reduceMotion]);

  const handleQuickSave = async () => {
    const trimmed = quickTitle.trim();
    if (!trimmed || quickSavingRef.current) return;
    setQuickError(null);

    if (quickMode === 'meal') {
      const parsed = Number(quickCalories.trim());
      if (!quickCalories.trim() || !Number.isFinite(parsed) || parsed <= 0 || parsed > 10000) {
        setQuickError(INVALID_CALORIES);
        quickCaloriesInput.current?.focus();
        return;
      }
    }

    quickSavingRef.current = true;
    setQuickSaving(true);
    try {
      if (quickMode === 'task') {
        await data.createTodo({ title: trimmed, priority: 'normal' });
        triggerBurst({ title: 'Task added', subtitle: trimmed, color: palette.blue });
      } else if (quickMode === 'habit') {
        await data.createHabit({
          name: trimmed,
          targetPerDay: 1,
          category: 'anytime',
          icon: 'wb-sunny',
          color: palette.green,
        });
        triggerBurst({
          title: 'Habit added!',
          subtitle: trimmed,
          color: palette.green,
          celebratePip: true,
        });
      } else {
        const kcal = Math.round(Number(quickCalories.trim()));
        // Honest quick calorie capture: do not fabricate protein/carbs/fats/fiber (P23).
        await data.logMeal({
          foodName: plainName(trimmed),
          calories: kcal,
          protein: 0,
          carbs: 0,
          fats: 0,
          fiber: 0,
          mealType: quickMealType,
        });
        triggerBurst({
          title: 'Meal logged!',
          subtitle: `${trimmed} • ${kcal} kcal`,
          color: palette.amber,
        });
      }
      setQuickTitle('');
      setQuickCalories('');
      setQuickError(null);
      closeQuickCapture();
    } catch (err) {
      const msg = getSaveFailureMessage(err, 'Could not save this item. Please check your input.');
      setQuickError(msg);
      showError('Save failed', msg);
    } finally {
      quickSavingRef.current = false;
      setQuickSaving(false);
    }
  };

  const badgeFor = (id: AppDestination): string | null => {
    if (data.loading || data.loadError) return null;
    if (id === 'momentum') return `${data.streakDays}d streak`;
    if (id === 'pomodoro' && data.focusMinutesToday > 0) return `${data.focusMinutesToday}m`;
    if (id === 'calories' && data.caloriesToday > 0) return `${data.caloriesToday} kcal`;
    return null;
  };

  const worldPreviewArt = {
    atelier: STUDIO_ART.heroValleyDay,
    obsidian: STUDIO_ART.heroValleyNight,
    terrarium: STUDIO_ART.heroValleyMoss,
    sunset: STUDIO_ART.heroValleyCanyon,
  } as const;

  const renderActiveStudio = () => {
    if (displayedSection === 'overview') {
      return (
        <SanctuaryHome
          onNavigate={onSelectSection}
          onLaunchFocus={handleLaunchFocus}
          onRequestDemoDay={() => openShellSheet('demo')}
        />
      );
    }
    if (displayedSection === 'habits') return <HabitGardenScreen />;
    if (displayedSection === 'todos') return <QuestBoardScreen onLaunchFocus={handleLaunchFocus} />;
    if (displayedSection === 'pomodoro') return <FocusObservatoryScreen />;
    if (displayedSection === 'workout') return inWorkout ? null : <EnergyArenaScreen />;
    if (displayedSection === 'calories') return <FlavorKitchenScreen />;
    return <TrophyVaultScreen />;
  };

  const visibleNavItems = isDesktop
    ? STUDIO_NAV_ITEMS
    : STUDIO_NAV_ITEMS.filter((item) => item.id !== 'momentum');
  const currentNavItem = STUDIO_NAV_ITEMS.find((item) => item.id === displayedSection);
  const hasActiveTabInRail = visibleNavItems.some((item) => item.id === displayedSection);
  const focusTabById = (id: AppDestination) => {
    if (Platform.OS === 'web') document.getElementById(`sh-section-tab-${id}`)?.focus();
  };

  const handleTabKeyDown = (
    items: readonly NavItem[],
    index: number,
    event: { key?: string; preventDefault?: () => void },
  ) => {
    if (items.length === 0) return;
    if (event.key === ' ' || event.key === 'Spacebar') {
      const currentItem = items[index];
      if (!currentItem) return;
      event.preventDefault?.();
      onSelectSection(currentItem.id);
      return;
    }
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % items.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + items.length) % items.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = items.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault?.();
    const nextItem = items[nextIndex];
    if (!nextItem) return;
    onSelectSection(nextItem.id);
    focusTabById(nextItem.id);
  };

  const getWebTabProps = (
    items: readonly NavItem[],
    item: NavItem,
    index: number,
    isRovingStop: boolean,
  ): Record<string, unknown> => {
    if (Platform.OS !== 'web') return {};
    return {
      'aria-controls': `sh-section-panel-${item.id}`,
      tabIndex: isRovingStop ? 0 : -1,
      onKeyDown: (event: { key?: string; preventDefault?: () => void }) =>
        handleTabKeyDown(items, index, event),
    };
  };

  const activePanelWebProps: Record<string, unknown> =
    Platform.OS === 'web'
      ? {
          role: 'tabpanel',
          ...(hasActiveTabInRail
            ? { 'aria-labelledby': `sh-section-tab-${displayedSection}` }
            : { 'aria-label': currentNavItem?.label ?? 'Studio' }),
        }
      : {};

  const sectionTabs = (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Section tabs"
      onLayout={isDesktop ? undefined : (event) => setDockHeight(event.nativeEvent.layout.height)}
      {...(Platform.OS === 'web'
        ? ({ 'aria-orientation': isDesktop ? 'vertical' : 'horizontal' } as Record<string, unknown>)
        : {})}
      style={
        isDesktop
          ? styles.tabs
          : [
              styles.dock,
              { backgroundColor: palette.dockBg },
              floatingDock ? styles.dockFloating : { borderTopColor: palette.border },
              keyboardHeight > 0 ? { display: 'none' } : null,
            ]
      }
    >
      {visibleNavItems.map((item, index) => {
        const active = displayedSection === item.id;
        const badge = isDesktop ? badgeFor(item.id) : null;
        const color = active ? palette.ink : palette.inkSoft;
        return (
          <Pressable
            key={item.id}
            nativeID={`sh-section-tab-${item.id}`}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: active }}
            aria-selected={active}
            {...getWebTabProps(
              visibleNavItems,
              item,
              index,
              active || (!hasActiveTabInRail && index === 0),
            )}
            onPress={() => onSelectSection(item.id)}
            cssInterop={false}
            style={({ pressed }) => [
              isDesktop ? styles.railTab : styles.dockTab,
              !isDesktop && !short && width / textScale < 335 ? { flexBasis: '30%' } : null,
              short ? { minHeight: STUDIO_LAYOUT.target, paddingVertical: 0 } : null,
              // The rail keeps its width, so an enlarged streak goes under its label.
              isDesktop && textScale > 1 ? { flexWrap: 'wrap' } : null,
              isDesktop && (active || pressed) ? { backgroundColor: palette.fill } : null,
            ]}
          >
            <Ionicons
              name={active ? item.icon : item.iconOutline}
              size={isDesktop ? 21 : 22}
              color={color}
            />
            {short ? null : (
              <Text
                style={{
                  ...STUDIO_TYPE.label,
                  flexShrink: 1,
                  // Android can round a centred label narrower than its text and drop the last letter.
                  alignSelf: isDesktop ? undefined : 'stretch',
                  fontSize: isDesktop ? 16 : width < 380 ? 11 : 12,
                  lineHeight: isDesktop ? 21 : 15,
                  letterSpacing: -0.2,
                  color,
                  textAlign: isDesktop ? 'left' : 'center',
                }}
              >
                {item.label}
              </Text>
            )}
            {badge ? (
              <Text
                style={{
                  ...STUDIO_TYPE.label,
                  fontWeight: '500',
                  marginLeft: 'auto',
                  color: palette.inkSoft,
                }}
              >
                {badge}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );

  const pip = (
    <Image
      accessibilityIgnoresInvertColors
      source={palette.isDark ? STUDIO_ART.companionPipNight : STUDIO_ART.companionPip}
      style={{ width: 44, height: 44, borderRadius: 15 }}
    />
  );
  const tool = (
    label: string,
    icon: keyof typeof Ionicons.glyphMap,
    onPress: () => void,
    selected?: boolean,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      {...(selected === undefined ? null : pressedProps(selected))}
      onPress={onPress}
      style={[
        styles.tool,
        selected ? { backgroundColor: palette.fill } : null,
        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
      ]}
    >
      <Ionicons name={icon} size={22} color={palette.ink} />
    </Pressable>
  );
  const openThemes = () => {
    playSound('tap');
    openShellSheet('themes');
  };
  const openStudioSettings = () => {
    playSound('tap');
    openSettings();
  };
  const passportActive = displayedSection === 'momentum';
  const onToday = displayedSection === 'overview';
  const vistaHeight = isDesktop ? 340 : 268;
  // With room to spare, the scene stands whole on the right and fades into the page.
  const sceneHeight = isDesktop ? 392 : 240;
  // Below the tablet's header icons.
  const sceneTop = isDesktop ? 0 : 44;
  const sceneWidth = Math.round((sceneHeight * 16) / 9);
  const wideScene = width >= 640;
  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: palette.bg,
          paddingTop: insets.top,
          paddingBottom: insets.bottom + keyboardHeight,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      {!settingsOpen && Platform.OS !== 'web' ? (
        <StatusBar style={palette.isDark ? 'light' : 'dark'} />
      ) : null}
      {isDesktop ? (
        <ScrollView
          style={[
            styles.rail,
            { backgroundColor: palette.railBg, borderRightColor: palette.border },
          ]}
          contentContainerStyle={styles.railContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.brand, { gap: 12 }]}>
            {pip}
            <Text style={[STUDIO_TYPE.section, { flexShrink: 1, color: palette.ink }]}>
              Super Habits
            </Text>
          </View>
          <TactileButton
            label="Quick Add"
            icon="add"
            accessibilityLabel="Quick Add"
            fullWidth
            onPress={openQuickAdd}
          />
          {sectionTabs}
          <View style={[styles.brand, { justifyContent: 'space-between' }]}>
            {tool('Themes', 'color-palette-outline', openThemes)}
            {tool('Open settings', 'settings-outline', openStudioSettings)}
            {tool(
              'Toggle sound effects',
              soundEnabled ? 'volume-high-outline' : 'volume-mute-outline',
              () => setSoundEnabled(!soundEnabled),
              soundEnabled,
            )}
          </View>
        </ScrollView>
      ) : null}

      <View style={{ flex: 1, minWidth: 0 }}>
        {inWorkout ? (
          <View
            nativeID={`sh-section-panel-${displayedSection}`}
            {...activePanelWebProps}
            style={{ flex: 1, minHeight: 0 }}
          >
            <SectionErrorBoundary label="Workout" onOpenSettings={openSettings}>
              <WorkoutSession />
            </SectionErrorBoundary>
          </View>
        ) : null}
        <View
          ref={pageRef}
          style={[
            { flex: 1, minHeight: 0 },
            short ? styles.shortPage : null,
            inWorkout ? { display: 'none' } : null,
          ]}
        >
          <ConnectivityIndicator />
          <ScrollView
            ref={canvas}
            style={[
              short ? styles.shortCanvas : { flex: 1, minHeight: 0 },
              // Keeps a focused control clear of the dock.
              Platform.OS === 'web' && floatingDock
                ? ({ scrollPaddingBottom: dockHeight + 28 } as object)
                : null,
            ]}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={{
              flexGrow: 1,
              paddingBottom: floatingDock ? dockHeight + 36 : 32,
            }}
            showsVerticalScrollIndicator={false}
          >
            {onToday ? (
              <View
                pointerEvents="none"
                aria-hidden
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: vistaHeight,
                  overflow: 'hidden',
                }}
              >
                <View
                  style={
                    wideScene
                      ? {
                          position: 'absolute',
                          top: sceneTop,
                          right: 0,
                          width: sceneWidth,
                          height: sceneHeight,
                        }
                      : { width: '100%', height: '100%' }
                  }
                >
                  <Image
                    source={worldPreviewArt[themeId]}
                    resizeMode="cover"
                    style={{ width: '100%', height: '100%' }}
                  />
                  {wideScene ? (
                    <LinearGradient
                      colors={[palette.bg, `${palette.bg}00`]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '46%' }}
                    />
                  ) : null}
                  {wideScene && sceneTop ? (
                    <LinearGradient
                      colors={[palette.bg, `${palette.bg}00`]}
                      style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 64 }}
                    />
                  ) : null}
                </View>
                <LinearGradient
                  colors={[`${palette.bg}00`, palette.bg]}
                  style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 110 }}
                />
              </View>
            ) : null}
            <View
              style={{
                paddingHorizontal: isDesktop ? STUDIO_LAYOUT.wideGutter : STUDIO_LAYOUT.gutter,
                paddingTop: isDesktop ? 24 : 8,
                maxWidth: STUDIO_LAYOUT.maxWidth,
                width: '100%',
                alignSelf: 'center',
              }}
            >
              {!isDesktop || !onToday ? (
                <View style={styles.bar}>
                  <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: tight ? '100%' : 'auto' }}>
                    {onToday ? (
                      pip
                    ) : (
                      <Text
                        nativeID={STUDIO_HEADING_ID}
                        accessibilityRole="header"
                        {...(Platform.OS === 'web' ? { tabIndex: -1 } : null)}
                        style={[STUDIO_TYPE.title, { color: palette.ink }]}
                      >
                        {currentNavItem?.label}
                      </Text>
                    )}
                  </View>
                  {isDesktop ? null : (
                    <View style={styles.brand}>
                      {tool(
                        `Open Passport, ${data.streakDays} day streak`,
                        passportActive ? 'trophy' : 'trophy-outline',
                        () => onSelectSection('momentum'),
                        passportActive,
                      )}
                      {tool('Themes', 'color-palette-outline', openThemes)}
                      {tool('Open settings', 'settings-outline', openStudioSettings)}
                      <TactileButton
                        icon="add"
                        accessibilityLabel="Quick Add"
                        size="sm"
                        onPress={openQuickAdd}
                        style={{ marginLeft: 6 }}
                      />
                    </View>
                  )}
                </View>
              ) : null}
              {data.loadError ? (
                <View
                  accessibilityRole="alert"
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: 16,
                    marginBottom: 16,
                    borderRadius: STUDIO_RADIUS.card,
                    backgroundColor: palette.coralSoft,
                  }}
                >
                  <Text style={[STUDIO_TYPE.label, { flex: 1, minWidth: 160, color: palette.ink }]}>
                    {data.loadError}
                  </Text>
                  <TactileButton label="Retry" size="sm" onPress={() => void refreshAll()} />
                </View>
              ) : null}

              <Animated.View
                key={displayedSection}
                nativeID={inWorkout ? undefined : `sh-section-panel-${displayedSection}`}
                {...(inWorkout ? null : activePanelWebProps)}
                style={{ opacity: contentFade, transform: [{ translateY: contentShift }] }}
              >
                <SectionErrorBoundary
                  key={displayedSection}
                  label={currentNavItem?.label}
                  onOpenSettings={openSettings}
                >
                  {data.loading ? (
                    <Text
                      accessibilityLiveRegion="polite"
                      style={[STUDIO_TYPE.body, { color: palette.inkSoft }]}
                    >
                      Loading {currentNavItem?.label}...
                    </Text>
                  ) : !data.loadError || hasLoaded ? (
                    renderActiveStudio()
                  ) : null}
                </SectionErrorBoundary>
              </Animated.View>
              {Platform.OS === 'web'
                ? visibleNavItems
                    .filter((item) => item.id !== displayedSection)
                    .map((item) => (
                      <View
                        key={`panel-stub-${item.id}`}
                        nativeID={`sh-section-panel-${item.id}`}
                        {...({
                          role: 'tabpanel',
                          'aria-labelledby': `sh-section-tab-${item.id}`,
                          'aria-hidden': true,
                        } as Record<string, unknown>)}
                        style={{ display: 'none' }}
                      />
                    ))
                : null}
            </View>
          </ScrollView>
        </View>

        {!isDesktop && !inWorkout ? sectionTabs : null}
      </View>

      {/* ================================================================= */}
      {/* FULL-SCREEN SETTINGS & PORTABLE BACKUP MODAL (P01, S02, S24)      */}
      {/* ================================================================= */}
      <V2ModalDialog
        visible={settingsOpen}
        transparent={false}
        animationType="slide"
        presentationStyle="fullScreen"
        title="Settings"
        contentNativeID="sh-section-panel-settings"
        onClose={handleCloseSettings}
      >
        <SectionErrorBoundary label="Settings" onDismiss={handleCloseSettings}>
          <SettingsScreen visible={settingsOpen} onRequestClose={handleCloseSettings} />
        </SectionErrorBoundary>
      </V2ModalDialog>

      {/* ================================================================= */}
      {/* GLOBAL QUICK CAPTURE MODAL (⌘K / +)                               */}
      {/* ================================================================= */}
      <V2ModalDialog
        visible={quickAddOpen}
        transparent
        title="Quick Add"
        maxWidth={460}
        backdropStyle={styles.modalBackdrop}
        focusFirstInput
        onClose={closeQuickAdd}
        header={
          <V2DialogHeader
            title="Quick Add"
            closeLabel="Close Quick Add"
            closeDisabled={quickSaving}
            onClose={closeQuickAdd}
          />
        }
        footer={
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 10 }}
          >
            <TactileButton
              label="Cancel"
              tone="surface"
              size="md"
              disabled={quickSaving}
              onPress={closeQuickAdd}
            />
            <TactileButton
              label={quickSaving ? 'Saving...' : 'Add'}
              icon="add"
              tone="ink"
              size="md"
              disabled={!quickTitle.trim() || quickSaving}
              onPress={() => void handleQuickSave()}
            />
          </View>
        }
      >
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(['task', 'habit', 'meal'] as const).map((mode) => (
            <FilterChip
              choice
              key={mode}
              label={mode[0].toUpperCase() + mode.slice(1)}
              active={quickMode === mode}
              disabled={quickSaving}
              onPress={() => {
                setQuickMode(mode);
                setQuickError(null);
              }}
            />
          ))}
        </View>

        <TextInput
          accessibilityLabel={
            quickMode === 'task' ? 'Task title' : quickMode === 'habit' ? 'Habit name' : 'Meal name'
          }
          value={quickTitle}
          onChangeText={(txt) => {
            setQuickTitle(txt);
            if (quickError) setQuickError(null);
          }}
          onSubmitEditing={() => void handleQuickSave()}
          blurOnSubmit={Platform.OS !== 'web'}
          autoFocus={Platform.OS !== 'web'}
          editable={!quickSaving}
          placeholder={
            quickMode === 'task'
              ? 'e.g. Ship landing page polish'
              : quickMode === 'habit'
                ? 'e.g. Read 15 minutes before bed'
                : 'e.g. Berry protein smoothie'
          }
          placeholderTextColor={palette.inkMuted}
          style={fieldStyle(palette)}
        />

        {quickMode === 'meal' ? (
          <View style={{ gap: 8 }}>
            <View style={{ gap: 10 }}>
              <View style={{ gap: 4 }}>
                <KickerLabel>Calories (kcal)</KickerLabel>
                <TextInput
                  ref={quickCaloriesInput}
                  accessibilityLabel="Calories (kcal)"
                  {...(Platform.OS === 'web' && caloriesInvalid
                    ? { 'aria-invalid': true, 'aria-describedby': 'sh-quick-add-error' }
                    : null)}
                  value={quickCalories}
                  onChangeText={(txt) => {
                    setQuickCalories(txt);
                    if (quickError) setQuickError(null);
                  }}
                  keyboardType="numeric"
                  onSubmitEditing={() => void handleQuickSave()}
                  blurOnSubmit={Platform.OS !== 'web'}
                  editable={!quickSaving}
                  placeholder="e.g. 420"
                  placeholderTextColor={palette.inkMuted}
                  style={fieldStyle(palette)}
                />
              </View>
              <View
                style={{
                  flexDirection: 'row',
                  gap: 6,
                  flexWrap: 'wrap',
                }}
              >
                {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map((mt) => (
                  <FilterChip
                    choice
                    key={mt}
                    disabled={quickSaving}
                    label={mt[0].toUpperCase() + mt.slice(1)}
                    active={quickMealType === mt}
                    onPress={() => setQuickMealType(mt)}
                  />
                ))}
              </View>
            </View>
            <Text style={[STUDIO_TYPE.label, { fontWeight: '500', color: palette.inkSoft }]}>
              Calories only. Log macros in Nutrition.
            </Text>
          </View>
        ) : null}

        {quickError ? (
          <Text
            nativeID="sh-quick-add-error"
            accessibilityRole="alert"
            style={[STUDIO_TYPE.label, { color: palette.alert }]}
          >
            {quickError}
          </Text>
        ) : null}
      </V2ModalDialog>

      {/* ================================================================= */}
      {/* WORLD SKINS & STUDIO PREFERENCES MODAL                            */}
      {/* ================================================================= */}
      <V2ModalDialog
        visible={shellSheet === 'themes'}
        transparent
        animationType="none"
        title="Themes"
        maxWidth={540}
        backdropStyle={styles.modalBackdrop}
        onClose={closeShellSheet}
        header={
          <V2DialogHeader title="Themes" closeLabel="Close Themes" onClose={closeShellSheet} />
        }
      >
        <Text style={[STUDIO_TYPE.body, { color: palette.inkSoft }]}>
          Themes change your studios. Settings has its own appearance.
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {WORLD_ORDER.map((id) => {
            const w = WORLD_PALETTES[id];
            const selected = themeId === id;
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={`${w.name} world theme`}
                accessibilityState={{ selected }}
                {...pressedProps(selected)}
                onPress={() => {
                  playSound('combo');
                  setThemeId(id);
                }}
                style={[
                  {
                    flexBasis: '47%',
                    flexGrow: 1,
                    borderRadius: 22,
                    overflow: 'hidden',
                    backgroundColor: w.fill,
                    borderWidth: 3,
                    borderColor: selected ? palette.ink : 'transparent',
                  },
                  Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                ]}
              >
                <View
                  style={{
                    width: '100%',
                    height: 92,
                    overflow: 'hidden',
                    backgroundColor: w.bgWash,
                  }}
                >
                  <Image
                    source={worldPreviewArt[id]}
                    style={{ width: '100%', height: '100%' }}
                    resizeMode="cover"
                  />
                </View>
                <View
                  style={{
                    minHeight: 48,
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    flexDirection: tight ? 'column' : 'row',
                    alignItems: tight ? 'flex-start' : 'center',
                    gap: 6,
                  }}
                >
                  <Text style={[STUDIO_TYPE.label, tight ? null : { flex: 1 }, { color: w.ink }]}>
                    {w.name}
                  </Text>
                  {selected ? <Ionicons name="checkmark-circle" size={20} color={w.ink} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Studio Toggles, Settings & Demo Day */}
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <View style={{ maxWidth: '100%', flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <TactileButton
              label={soundEnabled ? 'Sound on' : 'Sound off'}
              icon={soundEnabled ? 'volume-high' : 'volume-mute'}
              tone="surface"
              size="sm"
              onPress={() => setSoundEnabled(!soundEnabled)}
            />
            <TactileButton
              label="Settings and backup"
              icon="settings-outline"
              tone="surface"
              size="sm"
              onPress={openSettings}
            />
          </View>
          {data.isEmptyWorkspace ? (
            <TactileButton
              label="Load a demo day"
              icon="sparkles"
              tone="ink"
              size="sm"
              onPress={() => openShellSheet('demo')}
            />
          ) : null}
        </View>
      </V2ModalDialog>

      {/* ================================================================= */}
      {/* DEMO DAY CONFIRMATION MODAL (P03: explicit backup disclosure)     */}
      {/* ================================================================= */}
      <V2ModalDialog
        visible={shellSheet === 'demo'}
        transparent
        title="Load a Demo Day?"
        scroll
        backdropStyle={styles.modalBackdrop}
        onClose={closeShellSheet}
      >
        <TactileCard variant="hero" style={{ width: '100%', maxWidth: 440, padding: 24, gap: 14 }}>
          <Text style={[STUDIO_TYPE.section, { color: palette.ink }]}>Load a Demo Day?</Text>
          <Text style={[STUDIO_TYPE.body, { color: palette.inkSoft }]}>
            This writes real sample habits, tasks, routines, a focus session, and meals into your
            local database. If you plan to import a backup file on this device, open Settings and
            import first. File import requires a completely empty workspace.
          </Text>
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 10 }}
          >
            <TactileButton label="Cancel" tone="surface" size="sm" onPress={closeShellSheet} />
            <TactileButton
              label="Import Backup Instead"
              tone="surface"
              size="sm"
              onPress={openSettings}
            />
            <TactileButton
              label="Load Demo"
              disabled={!data.isEmptyWorkspace}
              icon="sparkles"
              tone="ink"
              size="sm"
              onPress={() => {
                closeShellSheet();
                playSound('fanfare');
                void data.seedPlaygroundData();
              }}
            />
          </View>
        </TactileCard>
      </V2ModalDialog>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
    minHeight: 0,
  },
  rail: {
    width: STUDIO_LAYOUT.railWidth,
    flexGrow: 0,
    flexShrink: 0,
    borderRightWidth: 1,
  },
  railContent: {
    paddingHorizontal: STUDIO_LAYOUT.gutter,
    paddingVertical: 24,
    flexGrow: 1,
    gap: 24,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  tabs: { gap: 4, flexGrow: 1 },
  railTab: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: STUDIO_RADIUS.control,
  },
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    minHeight: 48,
    marginBottom: 12,
  },
  tool: {
    width: STUDIO_LAYOUT.target,
    height: STUDIO_LAYOUT.target,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: STUDIO_RADIUS.pill,
  },
  dock: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignSelf: 'center',
    width: '100%',
    maxWidth: 680,
    padding: 4,
    borderTopWidth: 1,
    borderTopColor: 'transparent',
  },
  dockFloating: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    width: 'auto',
    minHeight: 68,
    // Centres the bar once a tablet is wider than it needs to be.
    marginHorizontal: 'auto',
    borderTopWidth: 0,
    borderRadius: 26,
    boxShadow: '0 10px 30px rgba(20, 16, 30, 0.10), 0 1px 3px rgba(20, 16, 30, 0.05)',
  },
  dockTab: {
    flex: 1,
    minWidth: STUDIO_LAYOUT.target,
    minHeight: 60,
    gap: 4,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  shortPage: { overflowX: 'hidden', overflowY: 'auto' },
  shortCanvas: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    overflowX: 'visible',
    overflowY: 'visible',
  },
  modalBackdrop: { padding: 8 },
});
