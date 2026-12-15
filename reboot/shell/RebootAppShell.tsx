import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  DISPLAY_FONT,
  MONO_FONT,
  SANS_FONT,
  SERIF_FONT,
  WORLD_ORDER,
  WORLD_PALETTES,
  useWorldTheme,
} from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootSession } from '@/reboot/store/useRebootSession';
import { STUDIO_ART } from '@/reboot/assets';
import {
  FilterChip,
  KickerLabel,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import { PolyBackdrop } from '@/reboot/components/PolyBackdrop';
import { STUDIO_NAV_ITEMS } from '@/reboot/shell/navItems';
import { useAppNavigation, type AppDestination } from '@/core/providers/navigationContext';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import { SettingsScreen } from '@/features/settings/SettingsScreen';
import type { Todo } from '@/core/db/types';
import { SanctuaryHome } from '@/reboot/screens/SanctuaryHome';
import { HabitGardenScreen } from '@/reboot/screens/HabitGardenScreen';
import { QuestBoardScreen } from '@/reboot/screens/QuestBoardScreen';
import { FocusObservatoryScreen } from '@/reboot/screens/FocusObservatoryScreen';
import { EnergyArenaScreen } from '@/reboot/screens/EnergyArenaScreen';
import { FlavorKitchenScreen } from '@/reboot/screens/FlavorKitchenScreen';
import { TrophyVaultScreen } from '@/reboot/screens/TrophyVaultScreen';

export function RebootAppShell() {
  const { palette, themeId, setThemeId } = useWorldTheme();
  const { soundEnabled, setSoundEnabled, reduceMotion, playSound, triggerBurst, showError } =
    useRebootFX();
  const data = useRebootData();
  const session = useRebootSession();
  const {
    activeDestination,
    activeSection: coreActiveSection,
    setActiveDestination,
    openSettings,
    closeSettings,
  } = useAppNavigation();
  const { width } = useWindowDimensions();

  const isDesktop = width >= 980;
  // Settings and Assistant open the Settings modal over the last core studio
  // rather than silently falling through to Passport (S02, P01, S24).
  const settingsOpen = activeDestination === 'settings' || activeDestination === 'assistant';
  const displayedSection: AppDestination = settingsOpen ? coreActiveSection : activeDestination;

  const onSelectSection = (dest: AppDestination) => {
    playSound('tap');
    setActiveDestination(dest);
  };

  const handleCloseSettings = () => {
    closeSettings();
    void data.refreshAll();
  };

  const [focusLinkedTodo, setFocusLinkedTodo] = useState<Todo | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickMode, setQuickMode] = useState<'task' | 'habit' | 'meal'>('task');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickCalories, setQuickCalories] = useState('');
  const [quickMealType, setQuickMealType] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>(
    'lunch',
  );
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickSaving, setQuickSaving] = useState(false);
  const quickSavingRef = useRef(false);

  const [worldModalOpen, setWorldModalOpen] = useState(false);
  const [confirmDemoOpen, setConfirmDemoOpen] = useState(false);

  const handleLaunchFocus = (todo?: Todo | null) => {
    setFocusLinkedTodo(todo ?? null);
    session.setFocusLinkedTodoId(todo?.id ?? null);
    setActiveDestination('pomodoro');
  };

  // Global Cmd+K / Ctrl+K Quick Capture shortcut on web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickError(null);
        setQuickAddOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Smooth spring entrance on studio switch (honors reduced motion — S05)
  const [contentFade] = useState(() => new Animated.Value(1));
  const [contentShift] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) {
      contentFade.setValue(1);
      contentShift.setValue(0);
      return;
    }
    contentFade.setValue(0.5);
    contentShift.setValue(8);
    Animated.parallel([
      Animated.timing(contentFade, {
        toValue: 1,
        duration: 210,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(contentShift, {
        toValue: 0,
        tension: 200,
        friction: 20,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, [displayedSection, contentFade, contentShift, reduceMotion]);

  const handleQuickSave = async () => {
    const trimmed = quickTitle.trim();
    if (!trimmed || quickSavingRef.current) return;
    setQuickError(null);

    if (quickMode === 'meal') {
      const parsed = Number(quickCalories.trim());
      if (!quickCalories.trim() || !Number.isFinite(parsed) || parsed <= 0 || parsed > 10000) {
        setQuickError('Enter a valid calorie amount between 1 and 10,000 kcal.');
        return;
      }
    }

    quickSavingRef.current = true;
    setQuickSaving(true);
    try {
      if (quickMode === 'task') {
        await data.createTodo({ title: trimmed, priority: 'normal' });
        triggerBurst({ title: 'Task added!', subtitle: trimmed, color: palette.blue });
      } else if (quickMode === 'habit') {
        await data.createHabit({
          name: trimmed,
          targetPerDay: 1,
          category: 'anytime',
          icon: 'wb-sunny',
          color: palette.green,
        });
        triggerBurst({
          title: 'Habit planted!',
          subtitle: trimmed,
          color: palette.green,
          celebratePip: true,
        });
      } else {
        const kcal = Math.round(Number(quickCalories.trim()));
        // Honest quick calorie capture: do not fabricate protein/carbs/fats/fiber (P23).
        await data.logMeal({
          foodName: trimmed,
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
      setQuickAddOpen(false);
    } catch (err) {
      const msg = getSaveFailureMessage(err, 'Could not save this item. Please check your input.');
      setQuickError(msg);
      showError('Save failed', msg);
    } finally {
      quickSavingRef.current = false;
      setQuickSaving(false);
    }
  };

  const activeTodoCount = data.todos.filter((t) => !t.completed).length;

  const badgeFor = (id: AppDestination): string | null => {
    if (id === 'habits' && data.dueHabits.length > 0)
      return `${data.habitsDoneToday}/${data.dueHabits.length}`;
    if (id === 'todos' && activeTodoCount > 0) return `${activeTodoCount}`;
    if (id === 'pomodoro' && data.focusMinutesToday > 0) return `${data.focusMinutesToday}m`;
    if (id === 'calories' && data.caloriesToday > 0) return `${data.caloriesToday}`;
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
          onOpenQuickAdd={() => {
            setQuickError(null);
            setQuickAddOpen(true);
          }}
          onLaunchFocus={handleLaunchFocus}
          onRequestDemoDay={() => setConfirmDemoOpen(true)}
        />
      );
    }
    if (displayedSection === 'habits') return <HabitGardenScreen />;
    if (displayedSection === 'todos') return <QuestBoardScreen onLaunchFocus={handleLaunchFocus} />;
    if (displayedSection === 'pomodoro') {
      return (
        <FocusObservatoryScreen
          initialLinkedTodo={focusLinkedTodo}
          onClearLinkedTodo={() => setFocusLinkedTodo(null)}
        />
      );
    }
    if (displayedSection === 'workout') return <EnergyArenaScreen />;
    if (displayedSection === 'calories') return <FlavorKitchenScreen />;
    return <TrophyVaultScreen />;
  };

  const mobileDockItems = STUDIO_NAV_ITEMS.slice(0, 6);

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <PolyBackdrop />
      {/* ================================================================= */}
      {/* DESKTOP SCULPTED STUDIO RAIL                                      */}
      {/* ================================================================= */}
      {isDesktop ? (
        <View
          style={[
            styles.rail,
            {
              backgroundColor: palette.railBg,
              borderRightColor: palette.border,
            },
          ]}
        >
          {/* BRAND LOCKUP WITH PIP */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Super Habits Home"
            onPress={() => onSelectSection('overview')}
            style={[
              {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingHorizontal: 6,
                marginBottom: 14,
              },
              Platform.OS === 'web' ? { cursor: 'pointer' } : null,
            ]}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                overflow: 'hidden',
                borderWidth: 1.5,
                borderColor: palette.borderStrong,
                backgroundColor: palette.isDark ? '#14182B' : '#F5F0E6',
              }}
            >
              <Image
                source={palette.isDark ? STUDIO_ART.companionPipNight : STUDIO_ART.companionPip}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            </View>
            <View>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 19,
                  color: palette.ink,
                  letterSpacing: -0.5,
                }}
              >
                Super Habits
              </Text>
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 11,
                  color: palette.inkMuted,
                }}
              >
                {palette.name}
              </Text>
            </View>
          </Pressable>

          {/* QUIET STREAK & LEVEL PILL (taps open Passport) */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open Passport, ${data.streakDays} day streak, Level ${data.level}`}
            onPress={() => onSelectSection('momentum')}
            style={[
              {
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 13,
                backgroundColor: palette.surfaceSubtle,
                marginBottom: 12,
              },
              Platform.OS === 'web' ? { cursor: 'pointer' } : null,
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Ionicons name="flame" size={14} color={palette.coral} />
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 12,
                  color: palette.ink,
                }}
              >
                {data.streakDays}d streak
              </Text>
            </View>
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 11,
                color: palette.inkMuted,
              }}
            >
              LV {data.level}
            </Text>
          </Pressable>

          {/* SCROLLABLE NAVIGATION STACK (never obstructed on short desktop viewports — S01) */}
          <ScrollView
            accessibilityRole="tablist"
            accessibilityLabel="Section tabs"
            style={{ flex: 1, minHeight: 0 }}
            contentContainerStyle={{ gap: 5, paddingBottom: 10 }}
            showsVerticalScrollIndicator={false}
          >
            {STUDIO_NAV_ITEMS.map((item) => {
              const active = displayedSection === item.id;
              const accent = palette[item.accentKey];
              const badge = badgeFor(item.id);
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="tab"
                  accessibilityLabel={item.label}
                  accessibilityState={{ selected: active }}
                  aria-selected={active}
                  onPress={() => onSelectSection(item.id)}
                  style={[
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingVertical: 10,
                      paddingHorizontal: 13,
                      borderRadius: 16,
                      backgroundColor: active
                        ? palette.isDark
                          ? `${accent}24`
                          : `${accent}16`
                        : 'transparent',
                      borderWidth: 1.5,
                      borderColor: active ? `${accent}50` : 'transparent',
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer', userSelect: 'none' } : null,
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                    <View
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 10,
                        backgroundColor: active ? accent : palette.surfaceSubtle,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons
                        name={active ? item.icon : item.iconOutline}
                        size={16}
                        color={active ? '#FFFFFF' : palette.inkSoft}
                      />
                    </View>
                    <Text
                      style={{
                        fontFamily: DISPLAY_FONT,
                        fontWeight: active ? '800' : '700',
                        fontSize: 15,
                        color: active ? palette.ink : palette.inkSoft,
                      }}
                    >
                      {item.label}
                    </Text>
                  </View>

                  {badge ? (
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: active ? '800' : '700',
                        fontSize: 11,
                        color: active ? accent : palette.inkMuted,
                      }}
                    >
                      {badge}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>

          {/* RAIL BOTTOM CONTROLS (including Settings & Backup — P01) */}
          <View
            style={{
              gap: 10,
              paddingTop: 12,
              borderTopWidth: 1,
              borderTopColor: palette.border,
              flexShrink: 0,
            }}
          >
            <TactileButton
              label="Quick Add"
              icon="add"
              tone="surface"
              size="sm"
              fullWidth
              onPress={() => {
                setQuickError(null);
                setQuickAddOpen(true);
              }}
            />

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Choose world theme"
                onPress={() => {
                  playSound('tap');
                  setWorldModalOpen(true);
                }}
                style={[
                  {
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    paddingVertical: 10,
                    paddingHorizontal: 10,
                    borderRadius: 14,
                    backgroundColor: palette.surfaceSubtle,
                    borderWidth: 1,
                    borderColor: palette.border,
                  },
                  Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                ]}
              >
                <View style={{ flexDirection: 'row', gap: 3 }}>
                  {palette.swatch.slice(1).map((c, idx) => (
                    <View
                      key={idx}
                      style={{ width: 9, height: 9, borderRadius: 99, backgroundColor: c }}
                    />
                  ))}
                </View>
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '800',
                    fontSize: 12,
                    color: palette.ink,
                  }}
                >
                  Worlds
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Toggle sound effects"
                accessibilityState={{ selected: soundEnabled }}
                onPress={() => {
                  setSoundEnabled(!soundEnabled);
                }}
                style={[
                  {
                    width: 40,
                    height: 40,
                    borderRadius: 14,
                    backgroundColor: palette.surfaceSubtle,
                    borderWidth: 1,
                    borderColor: palette.border,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                  Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                ]}
              >
                <Ionicons
                  name={soundEnabled ? 'volume-high' : 'volume-mute'}
                  size={17}
                  color={soundEnabled ? palette.ink : palette.inkMuted}
                />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open settings"
                onPress={() => {
                  playSound('tap');
                  openSettings();
                }}
                style={[
                  {
                    width: 40,
                    height: 40,
                    borderRadius: 14,
                    backgroundColor: settingsOpen ? palette.coralSoft : palette.surfaceSubtle,
                    borderWidth: 1,
                    borderColor: settingsOpen ? palette.coral : palette.border,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                  Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                ]}
              >
                <Ionicons
                  name="settings-outline"
                  size={17}
                  color={settingsOpen ? palette.coral : palette.ink}
                />
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}

      {/* ================================================================= */}
      {/* MAIN SCROLLABLE STUDIO CANVAS                                     */}
      {/* ================================================================= */}
      <View style={{ flex: 1 }}>
        {/* MOBILE TOP BAR */}
        {!isDesktop ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 16,
              paddingTop: 14,
              paddingBottom: 10,
              backgroundColor: palette.dockBg,
              borderBottomWidth: 1,
              borderBottomColor: palette.border,
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Super Habits Home"
              onPress={() => onSelectSection('overview')}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 11,
                  overflow: 'hidden',
                  borderWidth: 1.5,
                  borderColor: palette.borderStrong,
                  backgroundColor: palette.isDark ? '#14182B' : '#F5F0E6',
                }}
              >
                <Image
                  source={palette.isDark ? STUDIO_ART.companionPipNight : STUDIO_ART.companionPip}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="cover"
                />
              </View>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 17,
                  color: palette.ink,
                }}
              >
                Super Habits
              </Text>
            </Pressable>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open Passport, ${data.streakDays} day streak`}
                onPress={() => onSelectSection('momentum')}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 99,
                  backgroundColor:
                    displayedSection === 'momentum' ? palette.coral : palette.coralSoft,
                }}
              >
                <Ionicons
                  name="trophy"
                  size={13}
                  color={displayedSection === 'momentum' ? '#FFFFFF' : palette.coral}
                />
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 12,
                    color: displayedSection === 'momentum' ? '#FFFFFF' : palette.coral,
                  }}
                >
                  {data.streakDays}d
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Choose world theme"
                onPress={() => {
                  playSound('tap');
                  setWorldModalOpen(true);
                }}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 11,
                  backgroundColor: palette.surfaceSubtle,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="color-palette" size={17} color={palette.ink} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open settings"
                onPress={() => {
                  playSound('tap');
                  openSettings();
                }}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 11,
                  backgroundColor: palette.surfaceSubtle,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="settings-outline" size={17} color={palette.ink} />
              </Pressable>

              <TactileButton
                icon="add"
                accessibilityLabel="Quick Add"
                tone="coral"
                size="sm"
                onPress={() => {
                  setQuickError(null);
                  setQuickAddOpen(true);
                }}
              />
            </View>
          </View>
        ) : null}

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: isDesktop ? 36 : 16,
            paddingTop: isDesktop ? 32 : 18,
            paddingBottom: isDesktop ? 64 : 128,
            maxWidth: 1180,
            width: '100%',
            alignSelf: 'center',
          }}
          showsVerticalScrollIndicator={false}
        >
          {data.loadError ? (
            <View
              accessibilityRole="alert"
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: 14,
                marginBottom: 16,
                borderRadius: 16,
                backgroundColor: palette.coralSoft,
                borderWidth: 1.5,
                borderColor: palette.coral,
              }}
            >
              <Text
                style={{
                  flex: 1,
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 13,
                  color: palette.ink,
                }}
              >
                {data.loadError}
              </Text>
              <TactileButton
                label="Retry"
                tone="coral"
                size="sm"
                onPress={() => void data.refreshAll()}
              />
            </View>
          ) : null}

          <Animated.View
            nativeID={`sh-section-panel-${displayedSection}`}
            style={{ opacity: contentFade, transform: [{ translateY: contentShift }] }}
          >
            {renderActiveStudio()}
          </Animated.View>
        </ScrollView>

        {/* MOBILE FLOATING SCULPTED BOTTOM DOCK */}
        {!isDesktop ? (
          <View
            pointerEvents="box-none"
            style={{
              position: 'absolute',
              bottom: 14,
              left: 12,
              right: 12,
              alignItems: 'center',
            }}
          >
            <View
              accessibilityRole="tablist"
              accessibilityLabel="Section tabs"
              style={[
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-around',
                  width: '100%',
                  maxWidth: 460,
                  paddingVertical: 8,
                  paddingHorizontal: 6,
                  borderRadius: 24,
                  backgroundColor: palette.dockBg,
                  borderWidth: 1.5,
                  borderColor: palette.borderStrong,
                  borderBottomWidth: 4,
                  borderBottomColor: palette.lipNeutral,
                },
                Platform.OS === 'web'
                  ? {
                      boxShadow: '0 14px 36px rgba(18, 16, 28, 0.16)',
                      backdropFilter: 'blur(14px)',
                    }
                  : null,
              ]}
            >
              {mobileDockItems.map((item) => {
                const active = displayedSection === item.id;
                const accent = palette[item.accentKey];
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="tab"
                    accessibilityLabel={item.label}
                    accessibilityState={{ selected: active }}
                    aria-selected={active}
                    onPress={() => onSelectSection(item.id)}
                    style={{
                      alignItems: 'center',
                      justifyContent: 'center',
                      paddingVertical: 6,
                      paddingHorizontal: 10,
                      borderRadius: 16,
                      backgroundColor: active ? `${accent}1E` : 'transparent',
                      gap: 2,
                    }}
                  >
                    <Ionicons
                      name={active ? item.icon : item.iconOutline}
                      size={20}
                      color={active ? accent : palette.inkMuted}
                    />
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: active ? '800' : '600',
                        fontSize: 10,
                        color: active ? accent : palette.inkMuted,
                      }}
                    >
                      {item.shortLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>

      {/* ================================================================= */}
      {/* FULL-SCREEN SETTINGS & PORTABLE BACKUP MODAL (P01, S02, S24)      */}
      {/* ================================================================= */}
      <Modal
        visible={settingsOpen}
        animationType={reduceMotion ? 'none' : 'slide'}
        presentationStyle="fullScreen"
        onRequestClose={handleCloseSettings}
      >
        <SettingsScreen visible={settingsOpen} onRequestClose={handleCloseSettings} />
      </Modal>

      {/* ================================================================= */}
      {/* GLOBAL QUICK CAPTURE MODAL (⌘K / +)                               */}
      {/* ================================================================= */}
      <Modal
        visible={quickAddOpen}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => setQuickAddOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <TactileCard
            variant="hero"
            style={{ width: '100%', maxWidth: 460, padding: 26, gap: 16 }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <View>
                <KickerLabel color={palette.coral}>COMMAND CAPTURE</KickerLabel>
                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 24,
                    color: palette.ink,
                  }}
                >
                  Add to Your Day
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close Quick Add"
                onPress={() => setQuickAddOpen(false)}
                style={{ padding: 6 }}
              >
                <Ionicons name="close" size={24} color={palette.inkSoft} />
              </Pressable>
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <FilterChip
                label="Task"
                active={quickMode === 'task'}
                accent={palette.blue}
                onPress={() => {
                  setQuickMode('task');
                  setQuickError(null);
                }}
              />
              <FilterChip
                label="Habit"
                active={quickMode === 'habit'}
                accent={palette.green}
                onPress={() => {
                  setQuickMode('habit');
                  setQuickError(null);
                }}
              />
              <FilterChip
                label="Meal"
                active={quickMode === 'meal'}
                accent={palette.amber}
                onPress={() => {
                  setQuickMode('meal');
                  setQuickError(null);
                }}
              />
            </View>

            <TextInput
              value={quickTitle}
              onChangeText={(txt) => {
                setQuickTitle(txt);
                if (quickError) setQuickError(null);
              }}
              onSubmitEditing={() => void handleQuickSave()}
              autoFocus
              editable={!quickSaving}
              placeholder={
                quickMode === 'task'
                  ? 'e.g. Ship landing page polish'
                  : quickMode === 'habit'
                    ? 'e.g. Read 15 minutes before bed'
                    : 'e.g. Berry protein smoothie'
              }
              placeholderTextColor={palette.inkMuted}
              style={{
                fontFamily: DISPLAY_FONT,
                fontWeight: '700',
                fontSize: 17,
                color: palette.ink,
                backgroundColor: palette.surfaceSubtle,
                borderRadius: 16,
                padding: 15,
                borderWidth: 1.5,
                borderColor: palette.border,
              }}
            />

            {quickMode === 'meal' ? (
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <KickerLabel>CALORIES (KCAL)</KickerLabel>
                    <TextInput
                      value={quickCalories}
                      onChangeText={(txt) => {
                        setQuickCalories(txt);
                        if (quickError) setQuickError(null);
                      }}
                      keyboardType="numeric"
                      editable={!quickSaving}
                      placeholder="e.g. 420"
                      placeholderTextColor={palette.inkMuted}
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 16,
                        color: palette.ink,
                        backgroundColor: palette.surfaceSubtle,
                        borderRadius: 12,
                        padding: 11,
                      }}
                    />
                  </View>
                  <View
                    style={{
                      flexDirection: 'row',
                      gap: 6,
                      flexWrap: 'wrap',
                      flex: 1.6,
                      marginTop: 14,
                    }}
                  >
                    {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map((mt) => (
                      <FilterChip
                        key={mt}
                        label={mt}
                        active={quickMealType === mt}
                        accent={palette.amber}
                        onPress={() => setQuickMealType(mt)}
                      />
                    ))}
                  </View>
                </View>
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontSize: 11,
                    color: palette.inkMuted,
                  }}
                >
                  Quick Add records calories only. Use Nutrition Table to log detailed macros.
                </Text>
              </View>
            ) : null}

            {quickError ? (
              <Text
                accessibilityRole="alert"
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 12,
                  color: palette.coral,
                }}
              >
                {quickError}
              </Text>
            ) : null}

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <TactileButton
                label="Cancel"
                tone="surface"
                size="md"
                disabled={quickSaving}
                onPress={() => setQuickAddOpen(false)}
              />
              <TactileButton
                label={quickSaving ? 'Saving...' : 'Capture'}
                icon="sparkles"
                tone={quickMode === 'task' ? 'blue' : quickMode === 'habit' ? 'green' : 'amber'}
                size="md"
                disabled={!quickTitle.trim() || quickSaving}
                onPress={() => void handleQuickSave()}
              />
            </View>
          </TactileCard>
        </View>
      </Modal>

      {/* ================================================================= */}
      {/* WORLD SKINS & STUDIO PREFERENCES MODAL                            */}
      {/* ================================================================= */}
      <Modal
        visible={worldModalOpen}
        transparent
        animationType="none"
        onRequestClose={() => setWorldModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <TactileCard
            variant="hero"
            style={{
              width: '100%',
              maxWidth: 540,
              maxHeight: '90%',
              padding: 24,
              gap: 16,
              backgroundColor: palette.surface,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <View>
                <KickerLabel color={palette.coral}>ATMOSPHERE & SKINS</KickerLabel>
                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 24,
                    color: palette.ink,
                  }}
                >
                  Choose Your World
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close World Picker"
                onPress={() => setWorldModalOpen(false)}
                style={{ padding: 6 }}
              >
                <Ionicons name="close" size={24} color={palette.inkSoft} />
              </Pressable>
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {WORLD_ORDER.map((id) => {
                const w = WORLD_PALETTES[id];
                const selected = themeId === id;
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="button"
                    accessibilityLabel={`${w.name} world theme`}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      playSound('combo');
                      setThemeId(id);
                    }}
                    style={[
                      {
                        width: '48%',
                        flexGrow: 1,
                        borderRadius: 20,
                        overflow: 'hidden',
                        backgroundColor: w.bg,
                        borderWidth: selected ? 2.5 : 1.5,
                        borderColor: selected ? w.coral : w.borderStrong,
                      },
                      Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <View
                      style={{
                        width: '100%',
                        height: 68,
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
                    <View style={{ padding: 13, gap: 7 }}>
                      <View
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <View style={{ flexDirection: 'row', gap: 5 }}>
                          {w.swatch.map((c, idx) => (
                            <View
                              key={idx}
                              style={{
                                width: 12,
                                height: 12,
                                borderRadius: 99,
                                backgroundColor: c,
                                borderWidth: 1,
                                borderColor: 'rgba(0,0,0,0.14)',
                              }}
                            />
                          ))}
                        </View>
                        {selected ? (
                          <Ionicons name="checkmark-circle" size={18} color={w.coral} />
                        ) : (
                          <Text
                            style={{
                              fontFamily: MONO_FONT,
                              fontWeight: '800',
                              fontSize: 10,
                              color: w.inkMuted,
                            }}
                          >
                            {w.badge}
                          </Text>
                        )}
                      </View>
                      <Text
                        style={{
                          fontFamily: DISPLAY_FONT,
                          fontWeight: '800',
                          fontSize: 15,
                          color: w.ink,
                        }}
                      >
                        {w.name}
                      </Text>
                      <Text
                        style={{
                          fontFamily: SANS_FONT,
                          fontSize: 11,
                          color: w.inkSoft,
                          lineHeight: 15,
                        }}
                      >
                        {w.subtitle}
                      </Text>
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
                paddingTop: 10,
                borderTopWidth: 1,
                borderTopColor: palette.border,
              }}
            >
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                <TactileButton
                  label={soundEnabled ? 'Audio: On' : 'Audio: Off'}
                  icon={soundEnabled ? 'volume-high' : 'volume-mute'}
                  tone="surface"
                  size="sm"
                  onPress={() => setSoundEnabled(!soundEnabled)}
                />
                <TactileButton
                  label="Settings & Backup"
                  icon="settings-outline"
                  tone="surface"
                  size="sm"
                  onPress={() => {
                    setWorldModalOpen(false);
                    openSettings();
                  }}
                />
              </View>
              {data.isEmptyWorkspace ? (
                <TactileButton
                  label="Seed Demo Day"
                  icon="sparkles"
                  tone="green"
                  size="sm"
                  onPress={() => {
                    setWorldModalOpen(false);
                    setConfirmDemoOpen(true);
                  }}
                />
              ) : (
                <Text
                  style={{
                    fontFamily: SERIF_FONT,
                    fontStyle: 'italic',
                    fontSize: 12,
                    color: palette.inkMuted,
                  }}
                >
                  Local SQLite data active & safe
                </Text>
              )}
            </View>
          </TactileCard>
        </View>
      </Modal>

      {/* ================================================================= */}
      {/* DEMO DAY CONFIRMATION MODAL (P03: explicit backup disclosure)     */}
      {/* ================================================================= */}
      <Modal
        visible={confirmDemoOpen}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => setConfirmDemoOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <TactileCard
            variant="hero"
            style={{ width: '100%', maxWidth: 440, padding: 24, gap: 14 }}
          >
            <KickerLabel color={palette.green}>SAMPLE WORKSPACE</KickerLabel>
            <Text
              style={{
                fontFamily: DISPLAY_FONT,
                fontWeight: '800',
                fontSize: 22,
                color: palette.ink,
              }}
            >
              Load a Demo Day?
            </Text>
            <Text
              style={{
                fontFamily: SANS_FONT,
                fontSize: 14,
                lineHeight: 20,
                color: palette.inkSoft,
              }}
            >
              This writes real sample habits, tasks, routines, a focus session, and meals into your
              local database. If you plan to import a backup file on this device, open Settings and
              import first—file import requires a completely empty workspace.
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <TactileButton
                label="Cancel"
                tone="surface"
                size="sm"
                onPress={() => setConfirmDemoOpen(false)}
              />
              <TactileButton
                label="Import Backup Instead"
                tone="surface"
                size="sm"
                onPress={() => {
                  setConfirmDemoOpen(false);
                  openSettings();
                }}
              />
              <TactileButton
                label="Load Demo"
                icon="sparkles"
                tone="green"
                size="sm"
                onPress={() => {
                  setConfirmDemoOpen(false);
                  playSound('fanfare');
                  void data.seedPlaygroundData();
                }}
              />
            </View>
          </TactileCard>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
    minHeight: '100%',
  },
  rail: {
    width: 262,
    borderRightWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 18,
    justifyContent: 'space-between',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 13, 21, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
});
