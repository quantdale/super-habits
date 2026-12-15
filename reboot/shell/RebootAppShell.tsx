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
import { useRebootFX } from '@/reboot/soundAndBurst';
import { useRebootData } from '@/reboot/store/useRebootData';
import { STUDIO_ART } from '@/reboot/assets';
import {
  FilterChip,
  KickerLabel,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import { PolyBackdrop } from '@/reboot/components/PolyBackdrop';
import { useAppNavigation, type AppDestination } from '@/core/providers/navigationContext';
import type { Todo } from '@/core/db/types';
import { SanctuaryHome } from '@/reboot/screens/SanctuaryHome';
import { HabitGardenScreen } from '@/reboot/screens/HabitGardenScreen';
import { QuestBoardScreen } from '@/reboot/screens/QuestBoardScreen';
import { FocusObservatoryScreen } from '@/reboot/screens/FocusObservatoryScreen';
import { EnergyArenaScreen } from '@/reboot/screens/EnergyArenaScreen';
import { FlavorKitchenScreen } from '@/reboot/screens/FlavorKitchenScreen';
import { TrophyVaultScreen } from '@/reboot/screens/TrophyVaultScreen';

export type NavItem = {
  id: AppDestination;
  label: string;
  shortLabel: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconOutline: keyof typeof Ionicons.glyphMap;
  accentKey: 'coral' | 'green' | 'blue' | 'violet' | 'amber' | 'pink';
};

export const STUDIO_NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    label: 'Today',
    shortLabel: 'Today',
    icon: 'sunny',
    iconOutline: 'sunny-outline',
    accentKey: 'coral',
  },
  {
    id: 'habits',
    label: 'Habits',
    shortLabel: 'Habits',
    icon: 'leaf',
    iconOutline: 'leaf-outline',
    accentKey: 'green',
  },
  {
    id: 'todos',
    label: 'Tasks',
    shortLabel: 'Tasks',
    icon: 'checkbox',
    iconOutline: 'checkbox-outline',
    accentKey: 'blue',
  },
  {
    id: 'pomodoro',
    label: 'Focus',
    shortLabel: 'Focus',
    icon: 'timer',
    iconOutline: 'timer-outline',
    accentKey: 'violet',
  },
  {
    id: 'workout',
    label: 'Workout',
    shortLabel: 'Gym',
    icon: 'barbell',
    iconOutline: 'barbell-outline',
    accentKey: 'coral',
  },
  {
    id: 'calories',
    label: 'Nutrition',
    shortLabel: 'Food',
    icon: 'restaurant',
    iconOutline: 'restaurant-outline',
    accentKey: 'amber',
  },
  {
    id: 'momentum',
    label: 'Passport',
    shortLabel: 'Streaks',
    icon: 'trophy',
    iconOutline: 'trophy-outline',
    accentKey: 'pink',
  },
];

const HASH_TO_SECTION: Record<string, AppDestination> = {
  today: 'overview',
  overview: 'overview',
  habits: 'habits',
  tasks: 'todos',
  todos: 'todos',
  focus: 'pomodoro',
  pomodoro: 'pomodoro',
  workout: 'workout',
  gym: 'workout',
  nutrition: 'calories',
  calories: 'calories',
  streaks: 'momentum',
  passport: 'momentum',
  momentum: 'momentum',
};

const SECTION_TO_HASH: Partial<Record<AppDestination, string>> = {
  overview: 'today',
  habits: 'habits',
  todos: 'tasks',
  pomodoro: 'focus',
  workout: 'workout',
  calories: 'nutrition',
  momentum: 'passport',
};

export function RebootAppShell() {
  const { palette, themeId, setThemeId } = useWorldTheme();
  const { soundEnabled, setSoundEnabled, playSound, triggerBurst } = useRebootFX();
  const data = useRebootData();
  const { activeDestination, setActiveDestination } = useAppNavigation();
  const { width } = useWindowDimensions();

  const isDesktop = width >= 980;
  const activeSection: AppDestination = activeDestination;
  const onSelectSection = (dest: AppDestination) => {
    playSound('tap');
    setActiveDestination(dest);
  };

  const [focusLinkedTodo, setFocusLinkedTodo] = useState<Todo | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickMode, setQuickMode] = useState<'task' | 'habit' | 'meal'>('task');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickCalories, setQuickCalories] = useState('420');
  const [quickMealType, setQuickMealType] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>(
    'lunch',
  );
  const [worldModalOpen, setWorldModalOpen] = useState(false);

  const handleLaunchFocus = (todo?: Todo | null) => {
    setFocusLinkedTodo(todo ?? null);
    setActiveDestination('pomodoro');
  };

  // Global Cmd+K / Ctrl+K Quick Capture shortcut on web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickAddOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // URL hash sync
  const initializedHashRef = useRef(false);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (!initializedHashRef.current) {
      initializedHashRef.current = true;
      const raw = window.location.hash.replace(/^#\/?/, '').toLowerCase();
      const target = HASH_TO_SECTION[raw];
      if (target && target !== activeSection) {
        setActiveDestination(target);
        return;
      }
    }
    const desired = SECTION_TO_HASH[activeSection] ?? 'today';
    const current = window.location.hash.replace(/^#\/?/, '').toLowerCase();
    if (current !== desired) {
      window.history.replaceState(null, '', `#${desired}`);
    }
  }, [activeSection, setActiveDestination]);

  // Smooth spring entrance on studio switch
  const contentFade = useRef(new Animated.Value(1)).current;
  const contentShift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    contentFade.setValue(0.5);
    contentShift.setValue(8);
    Animated.parallel([
      Animated.timing(contentFade, { toValue: 1, duration: 210, useNativeDriver: true }),
      Animated.spring(contentShift, {
        toValue: 0,
        tension: 200,
        friction: 20,
        useNativeDriver: true,
      }),
    ]).start();
  }, [activeSection, contentFade, contentShift]);

  const handleQuickSave = async () => {
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    if (quickMode === 'task') {
      await data.createTodo({ title: trimmed, priority: 'normal' });
      triggerBurst({ title: 'Task added!', subtitle: trimmed, xp: 10, color: palette.blue });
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
        xp: 15,
        color: palette.green,
        celebratePip: true,
      });
    } else {
      const kcal = Math.max(10, parseInt(quickCalories, 10) || 400);
      await data.logMeal({
        foodName: trimmed,
        calories: kcal,
        protein: Math.round((kcal * 0.25) / 4),
        carbs: Math.round((kcal * 0.45) / 4),
        fats: Math.round((kcal * 0.3) / 9),
        mealType: quickMealType,
      });
      triggerBurst({
        title: 'Meal logged!',
        subtitle: `${trimmed} • ${kcal} kcal`,
        xp: 12,
        color: palette.amber,
      });
    }
    setQuickTitle('');
    setQuickAddOpen(false);
  };

  const activeTodoCount = data.todos.filter((t) => !t.completed).length;

  const badgeFor = (id: AppDestination): string | null => {
    if (id === 'habits' && data.habits.length > 0)
      return `${data.habitsDoneToday}/${data.habits.length}`;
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
    if (activeSection === 'overview') {
      return (
        <SanctuaryHome
          onNavigate={onSelectSection}
          onOpenQuickAdd={() => setQuickAddOpen(true)}
          onLaunchFocus={handleLaunchFocus}
        />
      );
    }
    if (activeSection === 'habits') return <HabitGardenScreen />;
    if (activeSection === 'todos') return <QuestBoardScreen onLaunchFocus={handleLaunchFocus} />;
    if (activeSection === 'pomodoro') {
      return (
        <FocusObservatoryScreen
          initialLinkedTodo={focusLinkedTodo}
          onClearLinkedTodo={() => setFocusLinkedTodo(null)}
        />
      );
    }
    if (activeSection === 'workout') return <EnergyArenaScreen />;
    if (activeSection === 'calories') return <FlavorKitchenScreen />;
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
            onPress={() => onSelectSection('overview')}
            style={[
              {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingHorizontal: 6,
                marginBottom: 16,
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
                marginBottom: 16,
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

          {/* NAVIGATION STACK */}
          <View style={{ flex: 1, gap: 5 }}>
            {STUDIO_NAV_ITEMS.map((item) => {
              const active = activeSection === item.id;
              const accent = palette[item.accentKey];
              const badge = badgeFor(item.id);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => onSelectSection(item.id)}
                  style={[
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingVertical: 11,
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
          </View>

          {/* RAIL BOTTOM CONTROLS */}
          <View
            style={{ gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: palette.border }}
          >
            <TactileButton
              label="Quick Add"
              icon="add"
              tone="surface"
              size="sm"
              fullWidth
              onPress={() => setQuickAddOpen(true)}
            />

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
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
                    paddingHorizontal: 12,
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
                onPress={() => {
                  setSoundEnabled(!soundEnabled);
                }}
                accessibilityLabel="Toggle sound effects"
                style={[
                  {
                    width: 42,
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
                  size={18}
                  color={soundEnabled ? palette.ink : palette.inkMuted}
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

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Pressable
                onPress={() => onSelectSection('momentum')}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 11,
                  paddingVertical: 6,
                  borderRadius: 99,
                  backgroundColor: activeSection === 'momentum' ? palette.coral : palette.coralSoft,
                }}
              >
                <Ionicons
                  name="trophy"
                  size={13}
                  color={activeSection === 'momentum' ? '#FFFFFF' : palette.coral}
                />
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 12,
                    color: activeSection === 'momentum' ? '#FFFFFF' : palette.coral,
                  }}
                >
                  {data.streakDays}d
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  playSound('tap');
                  setWorldModalOpen(true);
                }}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 12,
                  backgroundColor: palette.surfaceSubtle,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="color-palette" size={18} color={palette.ink} />
              </Pressable>

              <TactileButton
                icon="add"
                tone="coral"
                size="sm"
                onPress={() => setQuickAddOpen(true)}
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
          <Animated.View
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
                const active = activeSection === item.id;
                const accent = palette[item.accentKey];
                return (
                  <Pressable
                    key={item.id}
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
      {/* GLOBAL QUICK CAPTURE MODAL (⌘K / +)                               */}
      {/* ================================================================= */}
      <Modal
        visible={quickAddOpen}
        transparent
        animationType="fade"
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
              <Pressable onPress={() => setQuickAddOpen(false)} style={{ padding: 6 }}>
                <Ionicons name="close" size={24} color={palette.inkSoft} />
              </Pressable>
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <FilterChip
                label="Task"
                active={quickMode === 'task'}
                accent={palette.blue}
                onPress={() => setQuickMode('task')}
              />
              <FilterChip
                label="Habit"
                active={quickMode === 'habit'}
                accent={palette.green}
                onPress={() => setQuickMode('habit')}
              />
              <FilterChip
                label="Meal"
                active={quickMode === 'meal'}
                accent={palette.amber}
                onPress={() => setQuickMode('meal')}
              />
            </View>

            <TextInput
              value={quickTitle}
              onChangeText={setQuickTitle}
              onSubmitEditing={() => void handleQuickSave()}
              autoFocus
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
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <KickerLabel>ESTIMATED KCAL</KickerLabel>
                  <TextInput
                    value={quickCalories}
                    onChangeText={setQuickCalories}
                    keyboardType="numeric"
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
            ) : null}

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <TactileButton
                label="Cancel"
                tone="surface"
                size="md"
                onPress={() => setQuickAddOpen(false)}
              />
              <TactileButton
                label="Capture"
                icon="sparkles"
                tone={quickMode === 'task' ? 'blue' : quickMode === 'habit' ? 'green' : 'amber'}
                size="md"
                disabled={!quickTitle.trim()}
                onPress={() => void handleQuickSave()}
              />
            </View>
          </TactileCard>
        </View>
      </Modal>

      {/* ================================================================= */}
      {/* NOT BORING INSPIRED WORLD SKINS & STUDIO PREFERENCES MODAL        */}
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
              <Pressable onPress={() => setWorldModalOpen(false)} style={{ padding: 6 }}>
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

            {/* Studio Toggles & Demo Day */}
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
              <TactileButton
                label={soundEnabled ? 'Tactile Audio: On' : 'Tactile Audio: Off'}
                icon={soundEnabled ? 'volume-high' : 'volume-mute'}
                tone="surface"
                size="sm"
                onPress={() => setSoundEnabled(!soundEnabled)}
              />
              {data.isEmptyWorkspace ? (
                <TactileButton
                  label="Seed Demo Day"
                  icon="sparkles"
                  tone="green"
                  size="sm"
                  onPress={() => {
                    setWorldModalOpen(false);
                    void data.seedPlaygroundData();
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
    paddingVertical: 20,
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
