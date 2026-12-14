import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Todo } from '@/core/db/types';
import { WORLD_ART } from '@/reboot/assets';
import { AmbientSkyCanvas, SKY_MOOD_ORDER, type SkyMood } from '@/reboot/components/AmbientSkyCanvas';
import { ChipPill, ClayButton, ClayCard } from '@/reboot/components/ClayPrimitives';
import { StickerPassportModal } from '@/reboot/components/StickerPassportModal';
import { useRebootFX } from '@/reboot/soundAndBurst';
import { useRebootData } from '@/reboot/store/useRebootData';
import {
  DISPLAY_FONT,
  WORLD_ORDER,
  WORLD_PALETTES,
  useWorldTheme,
} from '@/reboot/theme';
import type { RebootTab } from '@/reboot/types';
import { SanctuaryHome } from '@/reboot/screens/SanctuaryHome';
import { HabitGardenScreen } from '@/reboot/screens/HabitGardenScreen';
import { QuestBoardScreen } from '@/reboot/screens/QuestBoardScreen';
import { FocusObservatoryScreen } from '@/reboot/screens/FocusObservatoryScreen';
import { EnergyArenaScreen } from '@/reboot/screens/EnergyArenaScreen';
import { FlavorKitchenScreen } from '@/reboot/screens/FlavorKitchenScreen';
import { TrophyVaultScreen } from '@/reboot/screens/TrophyVaultScreen';

type DockItem = {
  id: RebootTab;
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  accent: (p: ReturnType<typeof useWorldTheme>['palette']) => string;
};

const LEFT_DOCK: DockItem[] = [
  { id: 'home', label: 'Home', icon: 'wb-sunny', accent: (p) => p.coral },
  { id: 'habits', label: 'Garden', icon: 'spa', accent: (p) => p.mint },
  { id: 'todos', label: 'Quests', icon: 'confirmation-number', accent: (p) => p.sky },
];

const RIGHT_DOCK: DockItem[] = [
  { id: 'focus', label: 'Orbit', icon: 'auto-awesome', accent: (p) => p.violet },
  { id: 'workout', label: 'Arena', icon: 'bolt', accent: (p) => p.coral },
  { id: 'nutrition', label: 'Kitchen', icon: 'restaurant', accent: (p) => p.gold },
];

const VALID_TABS: RebootTab[] = ['home', 'habits', 'todos', 'focus', 'workout', 'nutrition', 'vault'];

function readTabFromHash(): RebootTab {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'home';
  const raw = window.location.hash.replace(/^#/, '').trim() as RebootTab;
  return VALID_TABS.includes(raw) ? raw : 'home';
}

export function RebootAppShell() {
  const { palette, themeId, setThemeId, cycleTheme } = useWorldTheme();
  const { soundEnabled, setSoundEnabled, playSound, triggerBurst } = useRebootFX();
  const data = useRebootData();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isCompact = width < 640;

  const [activeTab, setActiveTab] = useState<RebootTab>(() => readTabFromHash());
  const [focusTodoTarget, setFocusTodoTarget] = useState<Todo | null>(null);
  const [sparkOpen, setSparkOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [passportOpen, setPassportOpen] = useState(false);
  const [skyMood, setSkyMoodState] = useState<SkyMood>(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('superhabits.reboot.skyMood') as SkyMood | null;
      if (saved && SKY_MOOD_ORDER.includes(saved)) return saved;
    }
    return palette.isDark ? 'fireflies' : 'sunny';
  });

  const setSkyMood = (next: SkyMood) => {
    setSkyMoodState(next);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.localStorage.setItem('superhabits.reboot.skyMood', next);
    }
  };

  const stageAnim = useRef(new Animated.Value(1)).current;
  const sparkOrbScale = useRef(new Animated.Value(1)).current;

  // Spark quick-add state
  const [sparkKind, setSparkKind] = useState<'habit' | 'quest' | 'meal'>('quest');
  const [sparkText, setSparkText] = useState('');
  const [sparkNumber, setSparkNumber] = useState('420');

  useEffect(() => {
    stageAnim.setValue(0);
    Animated.timing(stageAnim, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [activeTab, stageAnim]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onHashChange = () => {
      const next = readTabFromHash();
      setActiveTab((cur) => (cur === next ? cur : next));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (tab: RebootTab) => {
    if (tab !== activeTab) playSound('tap');
    setActiveTab(tab);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const targetHash = `#${tab}`;
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', targetHash);
      }
    }
  };

  const handleFocusTodo = (todo: Todo) => {
    setFocusTodoTarget(todo);
    navigate('focus');
  };

  const handleSparkSubmit = async () => {
    const clean = sparkText.trim();
    if (!clean) return;
    if (sparkKind === 'habit') {
      await data.createHabit({
        name: clean,
        targetPerDay: 1,
        category: 'anytime',
        icon: 'spa',
        color: palette.mint,
      });
      triggerBurst({ title: 'Habit Sprouted!', subtitle: clean, xp: 15, color: palette.mint });
    } else if (sparkKind === 'quest') {
      await data.createTodo({ title: clean, priority: 'normal' });
      triggerBurst({ title: 'Quest Ticket Issued!', subtitle: clean, xp: 10, color: palette.sky });
    } else {
      const kcal = Math.max(50, Number(sparkNumber) || 400);
      await data.logMeal({
        foodName: clean,
        calories: kcal,
        protein: Math.round((kcal * 0.25) / 4),
        carbs: Math.round((kcal * 0.45) / 4),
        fats: Math.round((kcal * 0.3) / 9),
        mealType: 'snack',
      });
      triggerBurst({ title: 'Plate Logged!', subtitle: `${clean} · ${kcal} kcal`, xp: 15, color: palette.gold });
    }
    setSparkText('');
    setSparkOpen(false);
  };

  const renderDockButton = (item: DockItem) => {
    const selected = activeTab === item.id;
    const hue = item.accent(palette);
    return (
      <Pressable
        key={item.id}
        onPress={() => navigate(item.id)}
        style={{
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: isCompact ? 8 : 14,
          paddingVertical: 8,
          borderRadius: 20,
          backgroundColor: selected ? `${hue}22` : 'transparent',
          minWidth: isCompact ? 46 : 66,
          gap: 3,
        }}
      >
        <View
          style={{
            width: 34,
            height: 30,
            borderRadius: 12,
            backgroundColor: selected ? hue : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <MaterialIcons
            name={item.icon}
            size={20}
            color={selected ? '#FFFFFF' : palette.inkMuted}
          />
        </View>
        <Text
          style={{
            fontSize: 10,
            fontWeight: selected ? '900' : '700',
            color: selected ? hue : palette.inkMuted,
          }}
        >
          {item.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: palette.bg,
        paddingTop: insets.top,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* AMBIENT LUMINOUS CLAY BLOBS IN BACKDROP */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: -120,
          left: -100,
          width: 420,
          height: 420,
          borderRadius: 999,
          backgroundColor: palette.bgAmbientA,
          opacity: palette.isDark ? 0.55 : 0.72,
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          bottom: -140,
          right: -100,
          width: 460,
          height: 460,
          borderRadius: 999,
          backgroundColor: palette.bgAmbientB,
          opacity: palette.isDark ? 0.45 : 0.7,
        }}
      />

      {/* AMBIENT ANIMATED SKY PARTICLES */}
      <AmbientSkyCanvas mood={skyMood} />

      {/* TOP LIVING COMPANION RIBBON */}
      <View
        style={{
          paddingHorizontal: isCompact ? 14 : 28,
          paddingTop: 10,
          paddingBottom: 8,
          maxWidth: 1240,
          width: '100%',
          alignSelf: 'center',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          zIndex: 20,
        }}
      >
        {/* Brand Home Medallion */}
        <Pressable
          onPress={() => navigate('home')}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 16,
              overflow: 'hidden',
              borderWidth: 2,
              borderColor: palette.coral,
              borderBottomWidth: 4,
              borderBottomColor: palette.coralDark,
            }}
          >
            <Image source={WORLD_ART.mascotPip} style={{ width: '100%', height: '100%' }} />
          </View>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontSize: isCompact ? 20 : 24,
                  fontWeight: '700',
                  color: palette.ink,
                  letterSpacing: -0.4,
                }}
              >
                super habits
              </Text>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontSize: isCompact ? 22 : 26,
                  fontWeight: '700',
                  color: palette.coral,
                }}
              >
                .
              </Text>
            </View>
            {!isCompact ? (
              <Text style={{ fontSize: 11, fontWeight: '800', color: palette.inkMuted, marginTop: -3 }}>
                {palette.name} · Local Sanctuary
              </Text>
            ) : null}
          </View>
        </Pressable>

        {/* Live Companion Status Pills */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {/* Vault / XP Pill */}
          <Pressable
            onPress={() => navigate('vault')}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: activeTab === 'vault' ? palette.pink : palette.surface,
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 999,
              borderWidth: 2,
              borderColor: activeTab === 'vault' ? palette.pink : palette.surfaceBorder,
              borderBottomWidth: 4,
              borderBottomColor: activeTab === 'vault' ? palette.pinkDark : palette.surfaceBevel,
            }}
          >
            <Text style={{ fontSize: 14 }}>🏆</Text>
            <Text
              style={{
                fontSize: 13,
                fontWeight: '900',
                color: activeTab === 'vault' ? '#FFFFFF' : palette.ink,
              }}
            >
              Lv.{data.level}
            </Text>
            {!isCompact ? (
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '800',
                  color: activeTab === 'vault' ? 'rgba(255,255,255,0.9)' : palette.goldDark,
                }}
              >
                {data.xpTotal} XP
              </Text>
            ) : null}
          </Pressable>

          {/* Sticker Passport Trigger */}
          <Pressable
            onPress={() => {
              playSound('pop');
              setPassportOpen(true);
            }}
            accessibilityLabel="Open sticker stamp passport"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: palette.goldSoft,
              paddingHorizontal: isCompact ? 10 : 12,
              paddingVertical: 8,
              borderRadius: 999,
              borderWidth: 2,
              borderColor: palette.gold,
              borderBottomWidth: 4,
              borderBottomColor: palette.goldDark,
            }}
          >
            <Text style={{ fontSize: 14 }}>🛂</Text>
            {!isCompact ? (
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '900',
                  color: palette.isDark ? '#FFFFFF' : palette.ink,
                }}
              >
                Passport
              </Text>
            ) : null}
          </Pressable>

          {/* 1-Tap World Theme Switcher */}
          <Pressable
            onPress={() => {
              playSound('pop');
              cycleTheme();
            }}
            accessibilityLabel="Switch world theme"
            style={{
              width: 40,
              height: 40,
              borderRadius: 15,
              backgroundColor: palette.surface,
              borderWidth: 2,
              borderColor: palette.surfaceBorder,
              borderBottomWidth: 4,
              borderBottomColor: palette.surfaceBevel,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons
              name={palette.isDark ? 'wb-sunny' : 'nightlight-round'}
              size={20}
              color={palette.isDark ? palette.gold : palette.violet}
            />
          </Pressable>

          {/* Studio Settings */}
          <Pressable
            onPress={() => {
              playSound('tap');
              setStudioOpen(true);
            }}
            accessibilityLabel="Open studio palette and settings"
            style={{
              width: 40,
              height: 40,
              borderRadius: 15,
              backgroundColor: palette.surface,
              borderWidth: 2,
              borderColor: palette.surfaceBorder,
              borderBottomWidth: 4,
              borderBottomColor: palette.surfaceBevel,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons name="tune" size={20} color={palette.ink} />
          </Pressable>
        </View>
      </View>

      {/* MAIN REALM STAGE */}
      <Animated.View
        style={{
          flex: 1,
          zIndex: 10,
          opacity: stageAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [0.35, 1],
          }),
          transform: [
            {
              translateY: stageAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [12, 0],
              }),
            },
            {
              scale: stageAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0.988, 1],
              }),
            },
          ],
        }}
      >
        {activeTab === 'home' ? (
          <SanctuaryHome
            onNavigate={navigate}
            onOpenSpark={() => {
              playSound('pop');
              setSparkOpen(true);
            }}
            onOpenPassport={() => {
              playSound('pop');
              setPassportOpen(true);
            }}
            skyMood={skyMood}
            onChangeSkyMood={setSkyMood}
            onFocusTodo={handleFocusTodo}
          />
        ) : null}
        {activeTab === 'habits' ? <HabitGardenScreen /> : null}
        {activeTab === 'todos' ? <QuestBoardScreen onFocusTodo={handleFocusTodo} /> : null}
        {activeTab === 'focus' ? (
          <FocusObservatoryScreen
            initialTodo={focusTodoTarget}
            onClearInitialTodo={() => setFocusTodoTarget(null)}
          />
        ) : null}
        {activeTab === 'workout' ? <EnergyArenaScreen /> : null}
        {activeTab === 'nutrition' ? <FlavorKitchenScreen /> : null}
        {activeTab === 'vault' ? <TrophyVaultScreen /> : null}
      </Animated.View>

      {/* FLOATING SPATIAL ISLAND DOCK */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: Math.max(16, insets.bottom + 10),
          alignItems: 'center',
          zIndex: 40,
          paddingHorizontal: 10,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: isCompact ? 2 : 6,
            backgroundColor: palette.dockBg,
            paddingHorizontal: isCompact ? 8 : 14,
            paddingVertical: 7,
            borderRadius: 32,
            borderWidth: 2,
            borderColor: palette.dockBorder,
            borderBottomWidth: 6,
            borderBottomColor: palette.surfaceBevel,
            shadowColor: palette.shadowColor,
            shadowOffset: { width: 0, height: 14 },
            shadowOpacity: palette.isDark ? 0.5 : 0.2,
            shadowRadius: 24,
            elevation: 14,
            ...(Platform.OS === 'web'
              ? ({ backdropFilter: 'blur(16px)' } as Record<string, string>)
              : {}),
          }}
        >
          {LEFT_DOCK.map(renderDockButton)}

          {/* GLOWING 3D SPARK ORB */}
          <Pressable
            onPress={() => {
              playSound('pop');
              setSparkOpen(true);
            }}
            onPressIn={() => {
              Animated.spring(sparkOrbScale, {
                toValue: 0.9,
                tension: 300,
                friction: 14,
                useNativeDriver: true,
              }).start();
            }}
            onPressOut={() => {
              Animated.spring(sparkOrbScale, {
                toValue: 1,
                tension: 220,
                friction: 10,
                useNativeDriver: true,
              }).start();
            }}
            accessibilityLabel="Quick Spark add"
            style={{
              marginHorizontal: isCompact ? 4 : 8,
            }}
          >
            <Animated.View style={{ transform: [{ scale: sparkOrbScale }] }}>
              <LinearGradient
                colors={[palette.coral, palette.pink]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 20,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 2,
                  borderColor: 'rgba(255,255,255,0.85)',
                  borderBottomWidth: 5,
                  borderBottomColor: palette.coralDark,
                  shadowColor: palette.coral,
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.36,
                  shadowRadius: 12,
                  elevation: 8,
                }}
              >
                <MaterialIcons name="add" size={28} color="#FFFFFF" />
              </LinearGradient>
            </Animated.View>
          </Pressable>

          {RIGHT_DOCK.map(renderDockButton)}
        </View>
      </View>

      {/* SPARK QUICK-CAPTURE MODAL */}
      <Modal visible={sparkOpen} transparent animationType="fade" onRequestClose={() => setSparkOpen(false)}>
        <Pressable
          onPress={() => setSparkOpen(false)}
          style={styles.modalBackdrop}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.modalCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.surfaceBorder,
                borderBottomColor: palette.surfaceBevel,
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Image source={WORLD_ART.mascotPip} style={{ width: 48, height: 48, borderRadius: 18 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 24, fontWeight: '700', color: palette.ink }}>
                  ✦ Quick Spark
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: palette.inkMuted }}>
                  Drop anything into your world in 2 seconds
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <ChipPill
                label="Quest"
                emoji="🎟️"
                active={sparkKind === 'quest'}
                color={palette.sky}
                onPress={() => setSparkKind('quest')}
              />
              <ChipPill
                label="Habit"
                emoji="🌿"
                active={sparkKind === 'habit'}
                color={palette.mint}
                onPress={() => setSparkKind('habit')}
              />
              <ChipPill
                label="Meal"
                emoji="🥑"
                active={sparkKind === 'meal'}
                color={palette.gold}
                onPress={() => setSparkKind('meal')}
              />
            </View>

            <TextInput
              value={sparkText}
              onChangeText={setSparkText}
              onSubmitEditing={() => void handleSparkSubmit()}
              placeholder={
                sparkKind === 'habit'
                  ? 'e.g. Evening journal 5 mins…'
                  : sparkKind === 'meal'
                    ? 'e.g. Matcha smoothie bowl…'
                    : 'e.g. Ship new prototype…'
              }
              placeholderTextColor={palette.inkMuted}
              autoFocus
              style={{
                backgroundColor: palette.surfaceAlt,
                borderRadius: 18,
                paddingHorizontal: 16,
                paddingVertical: 14,
                fontSize: 16,
                fontWeight: '700',
                color: palette.ink,
              }}
            />

            {sparkKind === 'meal' ? (
              <TextInput
                value={sparkNumber}
                onChangeText={setSparkNumber}
                keyboardType="numeric"
                placeholder="Calories (kcal)"
                placeholderTextColor={palette.inkMuted}
                style={{
                  backgroundColor: palette.surfaceAlt,
                  borderRadius: 16,
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  fontSize: 15,
                  fontWeight: '800',
                  color: palette.ink,
                }}
              />
            ) : null}

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <ClayButton
                label="Close"
                color={palette.surfaceAlt}
                shadowColor={palette.surfaceBevel}
                textColor={palette.ink}
                onPress={() => setSparkOpen(false)}
              />
              <ClayButton
                label="Spark It!"
                icon="bolt"
                color={
                  sparkKind === 'habit'
                    ? palette.mint
                    : sparkKind === 'meal'
                      ? palette.gold
                      : palette.sky
                }
                shadowColor="rgba(0,0,0,0.25)"
                disabled={!sparkText.trim()}
                onPress={() => void handleSparkSubmit()}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* STUDIO PALETTE & SANDBOX MODAL */}
      <Modal visible={studioOpen} transparent animationType="fade" onRequestClose={() => setStudioOpen(false)}>
        <Pressable onPress={() => setStudioOpen(false)} style={styles.modalBackdrop}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.modalCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.surfaceBorder,
                borderBottomColor: palette.surfaceBevel,
              },
            ]}
          >
            <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 26, fontWeight: '700', color: palette.ink }}>
              🎨 World Studio
            </Text>
            <Text style={{ fontSize: 13, fontWeight: '700', color: palette.inkMuted, marginTop: -8 }}>
              Switch your entire sensory palette anytime
            </Text>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {WORLD_ORDER.map((id) => {
                const wp = WORLD_PALETTES[id];
                const selected = themeId === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => {
                      playSound('pop');
                      setThemeId(id);
                    }}
                    style={{
                      width: '48%',
                      flexGrow: 1,
                      padding: 14,
                      borderRadius: 22,
                      backgroundColor: wp.bg,
                      borderWidth: selected ? 3 : 2,
                      borderColor: selected ? wp.coral : wp.surfaceBorder,
                      gap: 6,
                    }}
                  >
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {[wp.coral, wp.mint, wp.gold, wp.violet].map((dot) => (
                        <View
                          key={dot}
                          style={{ width: 14, height: 14, borderRadius: 999, backgroundColor: dot }}
                        />
                      ))}
                    </View>
                    <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 16, fontWeight: '700', color: wp.ink }}>
                      {wp.name}
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: wp.inkMuted }}>
                      {wp.tagline}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <ClayCard tintBg={palette.surfaceAlt} bevelHeight={3} style={{ padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <Text style={{ fontSize: 15, fontWeight: '800', color: palette.ink }}>
                  🔊 Tactile Sound Effects
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: palette.inkMuted }}>
                  Marimba pops & celebration chimes
                </Text>
              </View>
              <ClayButton
                label={soundEnabled ? 'On' : 'Muted'}
                size="sm"
                color={soundEnabled ? palette.mint : palette.inkMuted}
                shadowColor="rgba(0,0,0,0.22)"
                onPress={() => setSoundEnabled(!soundEnabled)}
              />
            </ClayCard>

            <ClayCard tintBg={palette.goldSoft} accentColor={palette.gold} bevelHeight={3} style={{ padding: 14, gap: 10 }}>
              <Text style={{ fontSize: 14, fontWeight: '900', color: palette.ink }}>
                ✨ Local Playground Demo Data
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: palette.inkSoft }}>
                Populates joyful sample habits, quests, workouts, focus & meals locally in SQLite (isolated from production).
              </Text>
              <ClayButton
                label={data.seeding ? 'Sprouting…' : 'Sprout Sample Day'}
                icon="auto-awesome"
                size="sm"
                color={palette.coral}
                shadowColor={palette.coralDark}
                disabled={data.seeding}
                onPress={async () => {
                  await data.seedPlaygroundData();
                  setStudioOpen(false);
                  triggerBurst({
                    title: 'Playground Sprouted!',
                    subtitle: 'All 6 worlds are now bursting with life',
                    xp: 100,
                    color: palette.mint,
                    celebratePip: true,
                  });
                }}
              />
            </ClayCard>

            <ClayButton
              label="Done"
              color={palette.ink}
              shadowColor="rgba(0,0,0,0.35)"
              textColor={palette.isDark ? '#131024' : '#FFFFFF'}
              onPress={() => setStudioOpen(false)}
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* COLLECTIBLE STICKER STAMP PASSPORT MODAL */}
      <StickerPassportModal visible={passportOpen} onClose={() => setPassportOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 12, 32, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    maxWidth: 490,
    borderRadius: 34,
    padding: 24,
    borderWidth: 2,
    borderBottomWidth: 7,
    gap: 16,
  },
});
