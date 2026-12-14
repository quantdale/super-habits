import React, { useRef } from 'react';
import {
  Animated,
  Image,
  type ImageSourcePropType,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { DISPLAY_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootFX } from '@/reboot/soundAndBurst';

export function ClayCard({
  children,
  style,
  accentColor,
  tintBg,
  bevelHeight = 5,
  onPress,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  accentColor?: string;
  tintBg?: string;
  bevelHeight?: number;
  onPress?: () => void;
}) {
  const { palette } = useWorldTheme();
  const scale = useRef(new Animated.Value(1)).current;

  const baseStyle: ViewStyle = {
    backgroundColor: tintBg ?? palette.surface,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: accentColor ? `${accentColor}44` : palette.surfaceBorder,
    borderBottomWidth: bevelHeight + 1,
    borderBottomColor: accentColor ? `${accentColor}88` : palette.surfaceBevel,
    shadowColor: palette.shadowColor,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: palette.isDark ? 0.34 : 0.1,
    shadowRadius: 18,
    elevation: 4,
  };

  if (!onPress) {
    return <View style={[baseStyle, style]}>{children}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        Animated.spring(scale, {
          toValue: 0.975,
          tension: 260,
          friction: 18,
          useNativeDriver: true,
        }).start();
      }}
      onPressOut={() => {
        Animated.spring(scale, {
          toValue: 1,
          tension: 220,
          friction: 14,
          useNativeDriver: true,
        }).start();
      }}
    >
      <Animated.View style={[baseStyle, { transform: [{ scale }] }, style]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

export function ClayButton({
  label,
  icon,
  onPress,
  color,
  shadowColor,
  textColor = '#FFFFFF',
  size = 'md',
  style,
  disabled,
}: {
  label: string;
  icon?: keyof typeof MaterialIcons.glyphMap;
  onPress: () => void;
  color?: string;
  shadowColor?: string;
  textColor?: string;
  size?: 'sm' | 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}) {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();
  const pressAnim = useRef(new Animated.Value(0)).current;

  const bg = color ?? palette.coral;
  const bevel = shadowColor ?? palette.coralDark;
  const padV = size === 'sm' ? 9 : size === 'lg' ? 16 : 12;
  const padH = size === 'sm' ? 14 : size === 'lg' ? 24 : 18;
  const fontSize = size === 'sm' ? 13 : size === 'lg' ? 16 : 14;

  const translateY = pressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 3],
  });

  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        playSound('tap');
        onPress();
      }}
      onPressIn={() => {
        Animated.timing(pressAnim, {
          toValue: 1,
          duration: 70,
          useNativeDriver: true,
        }).start();
      }}
      onPressOut={() => {
        Animated.spring(pressAnim, {
          toValue: 0,
          tension: 260,
          friction: 12,
          useNativeDriver: true,
        }).start();
      }}
      style={[{ opacity: disabled ? 0.5 : 1 }, style]}
    >
      <Animated.View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          backgroundColor: bg,
          paddingVertical: padV,
          paddingHorizontal: padH,
          borderRadius: 20,
          borderBottomWidth: 5,
          borderBottomColor: bevel,
          borderTopWidth: 1,
          borderTopColor: 'rgba(255,255,255,0.32)',
          transform: [{ translateY }],
          shadowColor: bg,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.28,
          shadowRadius: 12,
          elevation: 4,
        }}
      >
        {icon ? <MaterialIcons name={icon} size={fontSize + 4} color={textColor} /> : null}
        <Text
          style={{
            fontFamily: DISPLAY_FONT,
            fontSize,
            fontWeight: '700',
            color: textColor,
            letterSpacing: 0.1,
          }}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

export function ChipPill({
  label,
  emoji,
  active,
  color,
  onPress,
}: {
  label: string;
  emoji?: string;
  active: boolean;
  color: string;
  onPress: () => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();

  return (
    <Pressable
      onPress={() => {
        playSound('tap');
        onPress();
      }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 999,
        backgroundColor: active ? color : palette.surface,
        borderWidth: 2,
        borderColor: active ? color : palette.surfaceBorder,
        borderBottomWidth: active ? 4 : 3,
        borderBottomColor: active ? 'rgba(0,0,0,0.22)' : palette.surfaceBevel,
      }}
    >
      {emoji ? <Text style={{ fontSize: 14 }}>{emoji}</Text> : null}
      <Text
        style={{
          fontSize: 13,
          fontWeight: '800',
          color: active ? '#FFFFFF' : palette.inkSoft,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function RingGauge({
  progress,
  size = 92,
  strokeWidth = 10,
  color,
  trackColor,
  centerTop,
  centerBottom,
}: {
  progress: number;
  size?: number;
  strokeWidth?: number;
  color: string;
  trackColor?: string;
  centerTop: string;
  centerBottom?: string;
}) {
  const { palette } = useWorldTheme();
  const safeProgress = Number.isFinite(progress) ? progress : 0;
  const clamped = Math.max(0, Math.min(1, safeProgress));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor ?? (palette.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)')}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text
          style={{
            fontFamily: DISPLAY_FONT,
            fontSize: size > 110 ? 26 : 19,
            fontWeight: '700',
            color: palette.ink,
          }}
        >
          {centerTop}
        </Text>
        {centerBottom ? (
          <Text
            style={{
              fontSize: 10,
              fontWeight: '800',
              color: palette.inkMuted,
              textTransform: 'uppercase',
              letterSpacing: 0.6,
            }}
          >
            {centerBottom}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export function WorldHeroBanner({
  image,
  eyebrow,
  title,
  subtitle,
  accentColor,
  rightBadge,
  footerAction,
  height = 230,
}: {
  image: ImageSourcePropType;
  eyebrow: string;
  title: string;
  subtitle: string;
  accentColor: string;
  rightBadge?: React.ReactNode;
  footerAction?: React.ReactNode;
  height?: number;
}) {
  const { palette } = useWorldTheme();

  return (
    <View
      style={{
        height,
        borderRadius: 34,
        overflow: 'hidden',
        borderWidth: 2,
        borderColor: palette.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.85)',
        borderBottomWidth: 6,
        borderBottomColor: palette.isDark ? 'rgba(0,0,0,0.55)' : palette.surfaceBevel,
        shadowColor: palette.shadowColor,
        shadowOffset: { width: 0, height: 14 },
        shadowOpacity: palette.isDark ? 0.42 : 0.18,
        shadowRadius: 24,
        elevation: 8,
        position: 'relative',
      }}
    >
      <Image
        source={image}
        resizeMode="cover"
        style={[
          StyleSheet.absoluteFill,
          { width: '100%', height: '100%' },
        ]}
      />
      <LinearGradient
        colors={
          palette.isDark
            ? ['rgba(17, 13, 35, 0.86)', 'rgba(17, 13, 35, 0.48)', 'rgba(17, 13, 35, 0.18)']
            : ['rgba(24, 17, 38, 0.72)', 'rgba(24, 17, 38, 0.34)', 'rgba(24, 17, 38, 0.06)']
        }
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={{
          flex: 1,
          padding: 24,
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <View style={{ flex: 1, maxWidth: 540, gap: 6 }}>
          <View
            style={{
              alignSelf: 'flex-start',
              backgroundColor: accentColor,
              paddingHorizontal: 12,
              paddingVertical: 5,
              borderRadius: 999,
              marginBottom: 4,
            }}
          >
            <Text
              style={{
                color: '#FFFFFF',
                fontSize: 11,
                fontWeight: '900',
                letterSpacing: 1,
                textTransform: 'uppercase',
              }}
            >
              {eyebrow}
            </Text>
          </View>
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontSize: Platform.OS === 'web' ? 34 : 28,
              lineHeight: Platform.OS === 'web' ? 38 : 32,
              fontWeight: '700',
              color: '#FFFFFF',
              textShadowColor: 'rgba(0,0,0,0.32)',
              textShadowOffset: { width: 0, height: 2 },
              textShadowRadius: 8,
            }}
          >
            {title}
          </Text>
          <Text
            style={{
              fontSize: 15,
              fontWeight: '700',
              color: 'rgba(255,255,255,0.9)',
              lineHeight: 20,
            }}
          >
            {subtitle}
          </Text>
          {footerAction ? <View style={{ marginTop: 10 }}>{footerAction}</View> : null}
        </View>
        {rightBadge ? <View style={{ alignSelf: 'flex-end' }}>{rightBadge}</View> : null}
      </View>
    </View>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  const { palette } = useWorldTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 12,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontFamily: DISPLAY_FONT,
            fontSize: 22,
            fontWeight: '700',
            color: palette.ink,
          }}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={{ fontSize: 13, fontWeight: '700', color: palette.inkMuted, marginTop: 2 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {action ?? null}
    </View>
  );
}
