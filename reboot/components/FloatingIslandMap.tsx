import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { WORLD_ART } from '@/reboot/assets';
import { ClayButton } from '@/reboot/components/ClayPrimitives';
import { useRebootFX } from '@/reboot/soundAndBurst';
import { useRebootData } from '@/reboot/store/useRebootData';
import { DISPLAY_FONT, useWorldTheme } from '@/reboot/theme';
import type { RebootTab } from '@/reboot/types';

type IslandPinConfig = {
  id: RebootTab;
  name: string;
  emoji: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  color: string;
  badge: string;
  progress: number;
  leftPct: number;
  topPct: number;
  phaseDelay: number;
};

function IslandHotspotPin({
  pin,
  compact,
  onPress,
}: {
  pin: IslandPinConfig;
  compact: boolean;
  onPress: () => void;
}) {
  const { palette } = useWorldTheme();
  const bobAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const pressScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const bobLoop = Animated.loop(
      Animated.sequence([
        Animated.delay(pin.phaseDelay),
        Animated.timing(bobAnim, {
          toValue: 1,
          duration: 1700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bobAnim, {
          toValue: 0,
          duration: 1700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.delay(pin.phaseDelay),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 2100,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    );

    bobLoop.start();
    pulseLoop.start();

    return () => {
      bobLoop.stop();
      pulseLoop.stop();
    };
  }, [bobAnim, pulseAnim, pin.phaseDelay]);

  const translateY = bobAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -7],
  });

  const haloScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.72],
  });

  const haloOpacity = pulseAnim.interpolate({
    inputRange: [0, 0.25, 1],
    outputRange: [0.65, 0.42, 0],
  });

  const orbSize = compact ? 46 : 54;
  const strokeWidth = 4;
  const radius = (orbSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0.06, Math.min(1, pin.progress));
  const dashOffset = circumference * (1 - clamped);

  return (
    <Animated.View
      style={[
        styles.pinAnchor,
        {
          left: `${pin.leftPct}%`,
          top: `${pin.topPct}%`,
          transform: [{ translateX: compact ? -48 : -60 }, { translateY }, { scale: pressScale }],
        },
      ]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={() => {
          Animated.spring(pressScale, {
            toValue: 0.92,
            tension: 300,
            friction: 14,
            useNativeDriver: true,
          }).start();
        }}
        onPressOut={() => {
          Animated.spring(pressScale, {
            toValue: 1,
            tension: 240,
            friction: 12,
            useNativeDriver: true,
          }).start();
        }}
        accessibilityRole="button"
        accessibilityLabel={`Open ${pin.name} (${pin.badge})`}
        style={{ alignItems: 'center', width: compact ? 96 : 120 }}
      >
        {/* Pulsing Glow Ring + Progress Halo + Glossy Orb */}
        <View style={{ width: orbSize, height: orbSize, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: orbSize,
              height: orbSize,
              borderRadius: 999,
              borderWidth: 3,
              borderColor: pin.color,
              backgroundColor: `${pin.color}30`,
              opacity: haloOpacity,
              transform: [{ scale: haloScale }],
            }}
          />

          <View
            style={{
              width: orbSize,
              height: orbSize,
              borderRadius: 999,
              backgroundColor: palette.isDark ? 'rgba(22, 16, 44, 0.94)' : 'rgba(255, 253, 248, 0.96)',
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: pin.color,
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.45,
              shadowRadius: 12,
              elevation: 8,
            }}
          >
            <Svg
              width={orbSize}
              height={orbSize}
              style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}
            >
              <Circle
                cx={orbSize / 2}
                cy={orbSize / 2}
                r={radius}
                stroke={palette.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.08)'}
                strokeWidth={strokeWidth}
                fill="none"
              />
              <Circle
                cx={orbSize / 2}
                cy={orbSize / 2}
                r={radius}
                stroke={pin.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${circumference} ${circumference}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                fill="none"
              />
            </Svg>

            <View
              style={{
                width: orbSize - 14,
                height: orbSize - 14,
                borderRadius: 999,
                backgroundColor: pin.color,
                alignItems: 'center',
                justifyContent: 'center',
                borderBottomWidth: 3,
                borderBottomColor: 'rgba(0,0,0,0.2)',
              }}
            >
              <MaterialIcons name={pin.icon} size={compact ? 18 : 21} color="#FFFFFF" />
            </View>
          </View>
        </View>

        {/* Floating Name + Live Completion Badge Pill */}
        <View
          style={{
            marginTop: 5,
            backgroundColor: palette.isDark ? 'rgba(24, 19, 46, 0.94)' : 'rgba(255, 252, 246, 0.95)',
            paddingHorizontal: compact ? 8 : 10,
            paddingVertical: 4,
            borderRadius: 14,
            borderWidth: 2,
            borderColor: pin.color,
            borderBottomWidth: 4,
            borderBottomColor: palette.isDark ? 'rgba(0,0,0,0.55)' : palette.surfaceBevel,
            alignItems: 'center',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.24,
            shadowRadius: 8,
            elevation: 6,
          }}
        >
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontSize: compact ? 11 : 12.5,
              fontWeight: '700',
              color: palette.ink,
            }}
            numberOfLines={1}
          >
            {pin.name}
          </Text>
          <View
            style={{
              marginTop: 2,
              backgroundColor: `${pin.color}24`,
              paddingHorizontal: 6,
              paddingVertical: 1,
              borderRadius: 999,
            }}
          >
            <Text
              style={{
                fontSize: compact ? 9.5 : 10.5,
                fontWeight: '900',
                color: pin.color,
              }}
              numberOfLines={1}
            >
              {pin.badge}
            </Text>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function FloatingIslandMap({
  onNavigate,
  onOpenSpark,
}: {
  onNavigate: (tab: RebootTab) => void;
  onOpenSpark: () => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound, triggerBurst } = useRebootFX();
  const data = useRebootData();
  const { width } = useWindowDimensions();
  const isWide = width >= 920;
  const isCompact = width < 560;

  const pendingTodosCount = useMemo(
    () => data.todos.filter((t) => t.completed === 0).length,
    [data.todos],
  );

  const pins: IslandPinConfig[] = useMemo(() => {
    const habitTotal = data.habits.length;
    const todoTotal = data.todos.length;
    const completedTodos = todoTotal - pendingTodosCount;
    const calGoal = Math.max(1, data.calorieGoal.calories || 2000);

    return [
      {
        id: 'habits',
        name: 'Habit Garden',
        emoji: '🌿',
        icon: 'spa',
        color: palette.mint,
        badge: habitTotal > 0 ? `${data.habitsDoneToday}/${habitTotal} bloomed` : 'Plant 1st',
        progress: habitTotal > 0 ? data.habitsDoneToday / habitTotal : 0,
        leftPct: isCompact ? 22 : 19,
        topPct: isCompact ? 27 : 28,
        phaseDelay: 0,
      },
      {
        id: 'todos',
        name: 'Quest Board',
        emoji: '🎟️',
        icon: 'confirmation-number',
        color: palette.sky,
        badge: pendingTodosCount > 0 ? `${pendingTodosCount} active` : 'All clear!',
        progress: todoTotal > 0 ? completedTodos / todoTotal : 1,
        leftPct: isCompact ? 76 : 77,
        topPct: isCompact ? 25 : 24,
        phaseDelay: 280,
      },
      {
        id: 'focus',
        name: 'Focus Orbit',
        emoji: '🚀',
        icon: 'auto-awesome',
        color: palette.violet,
        badge: `${data.focusMinutesToday}m orbit`,
        progress: Math.min(1, data.focusMinutesToday / 25),
        leftPct: 50,
        topPct: isCompact ? 45 : 40,
        phaseDelay: 520,
      },
      {
        id: 'workout',
        name: 'Energy Arena',
        emoji: '⚡',
        icon: 'bolt',
        color: palette.coral,
        badge: `${data.workoutsThisWeek} this wk`,
        progress: Math.min(1, data.workoutsThisWeek / 3),
        leftPct: isCompact ? 25 : 26,
        topPct: isCompact ? 67 : 64,
        phaseDelay: 760,
      },
      {
        id: 'nutrition',
        name: 'Flavor Kitchen',
        emoji: '🥑',
        icon: 'restaurant',
        color: palette.gold,
        badge: `${data.caloriesToday} kcal`,
        progress: Math.min(1, data.caloriesToday / calGoal),
        leftPct: isCompact ? 75 : 74,
        topPct: isCompact ? 68 : 65,
        phaseDelay: 980,
      },
    ];
  }, [
    data.habits.length,
    data.habitsDoneToday,
    data.todos.length,
    data.focusMinutesToday,
    data.workoutsThisWeek,
    data.caloriesToday,
    data.calorieGoal.calories,
    pendingTodosCount,
    palette.mint,
    palette.sky,
    palette.violet,
    palette.coral,
    palette.gold,
    isCompact,
  ]);

  const handleFlyToIsland = (pin: IslandPinConfig) => {
    playSound('pop');
    triggerBurst({
      title: `Flying to ${pin.name}`,
      subtitle: `${pin.emoji} ${pin.badge}`,
      color: pin.color,
    });
    onNavigate(pin.id);
  };

  return (
    <View
      style={{
        borderRadius: 36,
        overflow: 'hidden',
        borderWidth: 2,
        borderColor: palette.isDark ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.94)',
        borderBottomWidth: 7,
        borderBottomColor: palette.isDark ? 'rgba(0,0,0,0.62)' : palette.surfaceBevel,
        shadowColor: palette.shadowColor,
        shadowOffset: { width: 0, height: 16 },
        shadowOpacity: palette.isDark ? 0.45 : 0.22,
        shadowRadius: 28,
        elevation: 10,
        height: isWide ? 430 : isCompact ? 410 : 420,
        position: 'relative',
      }}
    >
      <Image
        source={WORLD_ART.islandMapDiorama}
        resizeMode="cover"
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
      />

      {/* Subtle framing scrims so top header & pins pop crisply while preserving the 3D clay world */}
      <LinearGradient
        colors={['rgba(18, 12, 34, 0.56)', 'rgba(18, 12, 34, 0.06)', 'rgba(18, 12, 34, 0.52)']}
        locations={[0, 0.48, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Top Diorama Header Ribbon */}
      <View
        style={{
          position: 'absolute',
          top: 16,
          left: 18,
          right: 18,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          zIndex: 12,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: 1 }}>
          <View
            style={{
              backgroundColor: palette.mint,
              paddingHorizontal: 12,
              paddingVertical: 5,
              borderRadius: 999,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900', letterSpacing: 0.8 }}>
              🏝️ FLOATING ISLAND MAP
            </Text>
          </View>
          {!isCompact ? (
            <View
              style={{
                backgroundColor: 'rgba(20, 15, 38, 0.58)',
                paddingHorizontal: 12,
                paddingVertical: 5,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.22)',
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>
                Tap any glowing realm to jump right in
              </Text>
            </View>
          ) : null}
        </View>

        <View
          style={{
            backgroundColor: 'rgba(20, 15, 38, 0.68)',
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 999,
            borderWidth: 1.5,
            borderColor: 'rgba(255,255,255,0.32)',
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>
            ⚡ {data.energyScore}% Energy
          </Text>
        </View>
      </View>

      {/* Interactive Island Hotspot Pins */}
      {pins.map((pin) => (
        <IslandHotspotPin
          key={pin.id}
          pin={pin}
          compact={isCompact}
          onPress={() => handleFlyToIsland(pin)}
        />
      ))}

      {/* Bottom Mini HUD Strip */}
      <View
        style={{
          position: 'absolute',
          bottom: 14,
          left: 16,
          right: 16,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          zIndex: 12,
        }}
      >
        <View
          style={{
            backgroundColor: 'rgba(20, 15, 38, 0.72)',
            paddingHorizontal: 13,
            paddingVertical: 7,
            borderRadius: 18,
            borderWidth: 1.5,
            borderColor: 'rgba(255,255,255,0.24)',
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>
            🔥 {data.streakDays}d streak · Lv.{data.level} · {data.xpTotal} XP
          </Text>
        </View>

        <ClayButton
          label="Quick Spark"
          icon="bolt"
          size="sm"
          color={palette.coral}
          shadowColor={palette.coralDark}
          onPress={onOpenSpark}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pinAnchor: {
    position: 'absolute',
    zIndex: 15,
  },
});
