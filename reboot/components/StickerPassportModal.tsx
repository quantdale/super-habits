import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { WORLD_ART } from '@/reboot/assets';
import { ClayButton, ClayCard } from '@/reboot/components/ClayPrimitives';
import { useRebootFX } from '@/reboot/soundAndBurst';
import { useRebootData } from '@/reboot/store/useRebootData';
import { DISPLAY_FONT, useWorldTheme, type WorldPalette } from '@/reboot/theme';

export type MoodStickerId =
  | 'sunlit'
  | 'focused'
  | 'energized'
  | 'cozy'
  | 'unstoppable'
  | 'grateful';

type MoodStickerDef = {
  id: MoodStickerId;
  label: string;
  emoji: string;
  tagline: string;
  accent: (p: WorldPalette) => string;
  tilt: string;
};

const MOOD_STICKERS: MoodStickerDef[] = [
  {
    id: 'sunlit',
    label: 'Sunlit',
    emoji: '☀️',
    tagline: 'Bright & breezy',
    accent: (p) => p.gold,
    tilt: '-3deg',
  },
  {
    id: 'focused',
    label: 'Focused',
    emoji: '🎯',
    tagline: 'Locked in orbit',
    accent: (p) => p.violet,
    tilt: '2deg',
  },
  {
    id: 'energized',
    label: 'Energized',
    emoji: '⚡',
    tagline: 'Full electric spark',
    accent: (p) => p.coral,
    tilt: '-2deg',
  },
  {
    id: 'cozy',
    label: 'Cozy',
    emoji: '🍵',
    tagline: 'Calm matcha flow',
    accent: (p) => p.mint,
    tilt: '3deg',
  },
  {
    id: 'unstoppable',
    label: 'Unstoppable',
    emoji: '🚀',
    tagline: 'Momentum mode',
    accent: (p) => p.sky,
    tilt: '-2.5deg',
  },
  {
    id: 'grateful',
    label: 'Grateful',
    emoji: '🌸',
    tagline: 'Heart full of joy',
    accent: (p) => p.pink,
    tilt: '2.5deg',
  },
];

type MilestoneStamp = {
  id: string;
  title: string;
  emoji: string;
  requirement: string;
  earned: boolean;
  color: string;
  tilt: string;
};

const PASSPORT_STORAGE_KEY = 'superhabits.reboot.passportStamps.v1';

function loadStoredMoodStamps(): Record<string, MoodStickerId> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PASSPORT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, MoodStickerId>;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

function saveStoredMoodStamps(next: Record<string, MoodStickerId>) {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PASSPORT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function StickerPassportModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound, triggerBurst } = useRebootFX();
  const data = useRebootData();

  const [stampsByDate, setStampsByDate] = useState<Record<string, MoodStickerId>>(loadStoredMoodStamps);
  const sealBounce = useRef(new Animated.Value(1)).current;

  const todayMoodId = stampsByDate[data.todayKey] ?? null;
  const todayMood = useMemo(
    () => MOOD_STICKERS.find((m) => m.id === todayMoodId) ?? null,
    [todayMoodId],
  );
  const totalMoodStamps = Object.keys(stampsByDate).length;

  const milestoneStamps: MilestoneStamp[] = useMemo(
    () => [
      {
        id: 'first-bloom',
        title: 'First Bloom',
        emoji: '🌱',
        requirement: 'Pop 1 habit today',
        earned: data.habitsDoneToday >= 1,
        color: palette.mint,
        tilt: '-3deg',
      },
      {
        id: 'garden-crown',
        title: 'Garden Crown',
        emoji: '👑',
        requirement: 'Complete all habits',
        earned: data.habits.length > 0 && data.habitsDoneToday >= data.habits.length,
        color: palette.gold,
        tilt: '2.5deg',
      },
      {
        id: 'quest-crusher',
        title: 'Quest Stamp',
        emoji: '🎟️',
        requirement: 'Stamp 1 quest done',
        earned: data.todosDoneToday >= 1,
        color: palette.sky,
        tilt: '-2deg',
      },
      {
        id: 'orbit-pioneer',
        title: 'Orbit Pioneer',
        emoji: '🪐',
        requirement: '15m+ focus today',
        earned: data.focusMinutesToday >= 15,
        color: palette.violet,
        tilt: '3deg',
      },
      {
        id: 'arena-spark',
        title: 'Arena Spark',
        emoji: '🏋️',
        requirement: '1+ workout this week',
        earned: data.workoutsThisWeek >= 1,
        color: palette.coral,
        tilt: '-2.5deg',
      },
      {
        id: 'flavor-chef',
        title: 'Flavor Chef',
        emoji: '🥗',
        requirement: 'Log a meal today',
        earned: data.caloriesToday > 0,
        color: palette.goldDark,
        tilt: '2deg',
      },
      {
        id: 'streak-keeper',
        title: 'Flame Keeper',
        emoji: '🔥',
        requirement: '3+ day streak',
        earned: data.streakDays >= 3,
        color: palette.coral,
        tilt: '-3deg',
      },
      {
        id: 'radiant-island',
        title: 'Radiant Isle',
        emoji: '🌟',
        requirement: '75%+ Day Energy',
        earned: data.energyScore >= 75,
        color: palette.pink,
        tilt: '2.5deg',
      },
    ],
    [
      data.habitsDoneToday,
      data.habits.length,
      data.todosDoneToday,
      data.focusMinutesToday,
      data.workoutsThisWeek,
      data.caloriesToday,
      data.streakDays,
      data.energyScore,
      palette,
    ],
  );

  const earnedCount = milestoneStamps.filter((s) => s.earned).length;

  const handleStampMood = (sticker: MoodStickerDef) => {
    const next = { ...stampsByDate, [data.todayKey]: sticker.id };
    setStampsByDate(next);
    saveStoredMoodStamps(next);

    sealBounce.setValue(0.65);
    Animated.spring(sealBounce, {
      toValue: 1,
      tension: 240,
      friction: 7,
      useNativeDriver: true,
    }).start();

    playSound('celebrate');
    triggerBurst({
      title: `Passport Stamped: ${sticker.label}!`,
      subtitle: `${sticker.emoji} ${sticker.tagline}`,
      xp: 10,
      color: sticker.accent(palette),
      celebratePip: true,
    });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={styles.backdrop}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            styles.passportSheet,
            {
              backgroundColor: palette.surface,
              borderColor: palette.surfaceBorder,
              borderBottomColor: palette.surfaceBevel,
              shadowColor: palette.shadowColor,
            },
          ]}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ gap: 18, paddingBottom: 8 }}
          >
            {/* Passport Crest Cover Banner */}
            <View
              style={{
                borderRadius: 26,
                overflow: 'hidden',
                height: 156,
                borderWidth: 2,
                borderColor: palette.gold,
                borderBottomWidth: 5,
                borderBottomColor: palette.goldDark,
                position: 'relative',
              }}
            >
              <Image
                source={WORLD_ART.stickerPassportCrest}
                resizeMode="cover"
                style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
              />
              <LinearGradient
                colors={['rgba(20, 14, 38, 0.82)', 'rgba(20, 14, 38, 0.38)', 'rgba(20, 14, 38, 0.2)']}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={StyleSheet.absoluteFill}
              />

              <Pressable
                onPress={() => {
                  playSound('tap');
                  onClose();
                }}
                accessibilityLabel="Close sticker passport"
                style={{
                  position: 'absolute',
                  top: 12,
                  right: 12,
                  width: 34,
                  height: 34,
                  borderRadius: 12,
                  backgroundColor: 'rgba(20, 14, 38, 0.62)',
                  borderWidth: 1.5,
                  borderColor: 'rgba(255,255,255,0.35)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 4,
                }}
              >
                <MaterialIcons name="close" size={18} color="#FFFFFF" />
              </Pressable>

              <View
                style={{
                  flex: 1,
                  padding: 18,
                  justifyContent: 'space-between',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View
                    style={{
                      backgroundColor: palette.gold,
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                      borderRadius: 999,
                    }}
                  >
                    <Text style={{ color: '#1F1830', fontSize: 10.5, fontWeight: '900', letterSpacing: 0.8 }}>
                      🛂 SANCTUARY PASSPORT
                    </Text>
                  </View>
                  <View
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.2)',
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                      borderRadius: 999,
                    }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
                      {earnedCount}/{milestoneStamps.length} Enamel Stamps
                    </Text>
                  </View>
                </View>

                <View>
                  <Text
                    style={{
                      fontFamily: DISPLAY_FONT,
                      fontSize: 26,
                      fontWeight: '700',
                      color: '#FFFFFF',
                      textShadowColor: 'rgba(0,0,0,0.35)',
                      textShadowOffset: { width: 0, height: 2 },
                      textShadowRadius: 6,
                    }}
                  >
                    Sticker Stamp Book
                  </Text>
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: 'rgba(255,255,255,0.9)' }}>
                    Stamp today’s vibe & collect shiny milestone enamel seals
                  </Text>
                </View>
              </View>
            </View>

            {/* Today's Official Stamp Seal Banner */}
            <ClayCard
              tintBg={todayMood ? `${todayMood.accent(palette)}18` : palette.surfaceAlt}
              accentColor={todayMood ? todayMood.accent(palette) : undefined}
              bevelHeight={3}
              style={{
                padding: 14,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                <Animated.View
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 18,
                    backgroundColor: todayMood ? todayMood.accent(palette) : palette.surface,
                    borderWidth: 2,
                    borderColor: todayMood ? 'rgba(255,255,255,0.75)' : palette.surfaceBorder,
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: [{ scale: sealBounce }, { rotate: todayMood ? todayMood.tilt : '0deg' }],
                  }}
                >
                  <Text style={{ fontSize: 26 }}>{todayMood ? todayMood.emoji : '✨'}</Text>
                </Animated.View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '900',
                      color: todayMood ? todayMood.accent(palette) : palette.inkMuted,
                      textTransform: 'uppercase',
                      letterSpacing: 0.7,
                    }}
                  >
                    {todayMood ? `Today’s Seal · ${data.todayKey}` : 'Unstamped Today'}
                  </Text>
                  <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 17, fontWeight: '700', color: palette.ink }}>
                    {todayMood ? `${todayMood.label} — ${todayMood.tagline}` : 'Pick a mood sticker below!'}
                  </Text>
                </View>
              </View>

              <View
                style={{
                  backgroundColor: palette.surface,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 14,
                  borderWidth: 1.5,
                  borderColor: palette.surfaceBorder,
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 16, fontWeight: '700', color: palette.ink }}>
                  {totalMoodStamps}
                </Text>
                <Text style={{ fontSize: 9.5, fontWeight: '800', color: palette.inkMuted }}>
                  DAYS
                </Text>
              </View>
            </ClayCard>

            {/* Daily Mood Sticker Stamper Grid */}
            <View style={{ gap: 10 }}>
              <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 18, fontWeight: '700', color: palette.ink }}>
                ✨ Stamp Today’s Mood
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {MOOD_STICKERS.map((sticker) => {
                  const active = todayMoodId === sticker.id;
                  const hue = sticker.accent(palette);
                  return (
                    <Pressable
                      key={sticker.id}
                      onPress={() => handleStampMood(sticker)}
                      style={{
                        width: '31%',
                        minWidth: 100,
                        flexGrow: 1,
                        paddingVertical: 12,
                        paddingHorizontal: 10,
                        borderRadius: 22,
                        backgroundColor: active ? hue : palette.surfaceAlt,
                        borderWidth: 2,
                        borderColor: active ? hue : palette.surfaceBorder,
                        borderBottomWidth: active ? 5 : 4,
                        borderBottomColor: active ? 'rgba(0,0,0,0.24)' : palette.surfaceBevel,
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Text style={{ fontSize: 26 }}>{sticker.emoji}</Text>
                      <Text
                        style={{
                          fontFamily: DISPLAY_FONT,
                          fontSize: 14,
                          fontWeight: '700',
                          color: active ? '#FFFFFF' : palette.ink,
                        }}
                      >
                        {sticker.label}
                      </Text>
                      <Text
                        style={{
                          fontSize: 10.5,
                          fontWeight: '800',
                          color: active ? 'rgba(255,255,255,0.9)' : palette.inkMuted,
                        }}
                        numberOfLines={1}
                      >
                        {active ? '✓ Stamped!' : sticker.tagline}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Milestone Enamel Stamps Collection */}
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 18, fontWeight: '700', color: palette.ink }}>
                  🏅 Milestone Enamel Stamps
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '900', color: palette.coral }}>
                  {earnedCount} / {milestoneStamps.length} collected
                </Text>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {milestoneStamps.map((stamp) => (
                  <Pressable
                    key={stamp.id}
                    onPress={() => {
                      if (stamp.earned) {
                        playSound('chime');
                        triggerBurst({
                          title: `${stamp.emoji} ${stamp.title}`,
                          subtitle: 'Enamel passport stamp unlocked!',
                          color: stamp.color,
                        });
                      } else {
                        playSound('tap');
                      }
                    }}
                    style={{
                      width: '47.5%',
                      flexGrow: 1,
                      padding: 12,
                      borderRadius: 22,
                      backgroundColor: stamp.earned
                        ? palette.isDark
                          ? `${stamp.color}26`
                          : `${stamp.color}16`
                        : palette.surfaceAlt,
                      borderWidth: 2,
                      borderStyle: stamp.earned ? 'solid' : 'dashed',
                      borderColor: stamp.earned ? stamp.color : palette.surfaceBorder,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      opacity: stamp.earned ? 1 : 0.64,
                    }}
                  >
                    <View
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: 15,
                        backgroundColor: stamp.earned ? stamp.color : palette.surface,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: 2,
                        borderColor: stamp.earned ? 'rgba(255,255,255,0.75)' : palette.surfaceBorder,
                        transform: [{ rotate: stamp.earned ? stamp.tilt : '0deg' }],
                      }}
                    >
                      <Text style={{ fontSize: 20 }}>{stamp.earned ? stamp.emoji : '🔒'}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontFamily: DISPLAY_FONT,
                          fontSize: 14,
                          fontWeight: '700',
                          color: palette.ink,
                        }}
                        numberOfLines={1}
                      >
                        {stamp.title}
                      </Text>
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '800',
                          color: stamp.earned ? stamp.color : palette.inkMuted,
                        }}
                        numberOfLines={1}
                      >
                        {stamp.earned ? '✦ Collected' : stamp.requirement}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>

            <ClayButton
              label="Close Passport"
              icon="check-circle"
              color={palette.ink}
              shadowColor="rgba(0,0,0,0.32)"
              textColor={palette.isDark ? '#131024' : '#FFFFFF'}
              onPress={onClose}
            />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 12, 32, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  passportSheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '88%',
    borderRadius: 34,
    padding: 20,
    borderWidth: 2,
    borderBottomWidth: 7,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.3,
    shadowRadius: 28,
    elevation: 16,
  },
});
