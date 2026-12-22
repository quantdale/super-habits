import React, { useEffect, useId, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { pressedProps } from '@/reboot/components/pressedProps';
import { Ionicons } from '@expo/vector-icons';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  LinearGradient as SvgGradient,
  Path,
  Polygon,
  Stop,
} from 'react-native-svg';
import {
  DISPLAY_FONT,
  MONO_FONT,
  SANS_FONT,
  SERIF_FONT,
  STUDIO_TYPE,
  pickOnFillInk,
  useWorldTheme,
} from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';

export type StudioIconName = keyof typeof Ionicons.glyphMap;

/**
 * Tactile 3D pushable button (Duolingo / Not Boring physicality).
 * Features a real darker bottom lip that physically depresses on press
 * plus subtle specular top sheen and mechanical sound feedback.
 */
export type TactileButtonTone =
  'coral' | 'green' | 'blue' | 'violet' | 'amber' | 'pink' | 'volt' | 'ink' | 'surface' | 'ghost';

export function TactileButton({
  label,
  icon,
  iconRight,
  onPress,
  tone = 'coral',
  customColor,
  customDeep,
  size = 'md',
  shape = 'squircle',
  fullWidth,
  disabled,
  accessibilityLabel,
  style,
}: {
  label?: string;
  icon?: StudioIconName;
  iconRight?: StudioIconName;
  onPress: () => void;
  tone?: TactileButtonTone;
  customColor?: string;
  customDeep?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  shape?: 'pill' | 'squircle';
  fullWidth?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useWorldTheme();
  const { playSound, reduceMotion } = useRebootFX();
  const [pressed, setPressed] = useState(false);

  const toneMap: Record<
    TactileButtonTone,
    { bg: string; deep: string; fg: string; border: string; hasLip: boolean }
  > = {
    coral: {
      bg: palette.coral,
      deep: palette.coralDeep,
      fg: pickOnFillInk(palette.coral),
      border: palette.coralDeep,
      hasLip: true,
    },
    green: {
      bg: palette.green,
      deep: palette.greenDeep,
      fg: pickOnFillInk(palette.green),
      border: palette.greenDeep,
      hasLip: true,
    },
    blue: {
      bg: palette.blue,
      deep: palette.blueDeep,
      fg: pickOnFillInk(palette.blue),
      border: palette.blueDeep,
      hasLip: true,
    },
    violet: {
      bg: palette.violet,
      deep: palette.violetDeep,
      fg: pickOnFillInk(palette.violet),
      border: palette.violetDeep,
      hasLip: true,
    },
    amber: {
      bg: palette.amber,
      deep: palette.amberDeep,
      fg: pickOnFillInk(palette.amber),
      border: palette.amberDeep,
      hasLip: true,
    },
    pink: {
      bg: palette.pink,
      deep: palette.pinkDeep,
      fg: pickOnFillInk(palette.pink),
      border: palette.pinkDeep,
      hasLip: true,
    },
    volt: {
      bg: palette.volt,
      deep: palette.voltDeep,
      fg: '#151806',
      border: palette.voltDeep,
      hasLip: true,
    },
    ink: {
      bg: palette.isDark ? '#F6F4EE' : '#181622',
      deep: palette.isDark ? '#C8C3B8' : '#08070D',
      fg: palette.isDark ? '#14131D' : '#FFFFFF',
      border: palette.isDark ? '#D0CBBF' : '#08070D',
      hasLip: true,
    },
    surface: {
      bg: palette.surface,
      deep: palette.lipNeutral,
      fg: palette.ink,
      border: palette.borderStrong,
      hasLip: true,
    },
    ghost: {
      bg: 'transparent',
      deep: 'transparent',
      fg: palette.inkSoft,
      border: 'transparent',
      hasLip: false,
    },
  };

  const resolved = customColor
    ? {
        bg: customColor,
        deep: customDeep ?? 'rgba(0,0,0,0.28)',
        fg: pickOnFillInk(customColor),
        border: customDeep ?? 'rgba(0,0,0,0.22)',
        hasLip: true,
      }
    : toneMap[tone];

  const metrics = {
    sm: {
      py: 8,
      px: label ? 14 : 10,
      fontSize: 13,
      iconSize: 15,
      radius: shape === 'pill' ? 999 : 13,
      lip: 3,
    },
    md: {
      py: 11,
      px: label ? 18 : 13,
      fontSize: 14,
      iconSize: 17,
      radius: shape === 'pill' ? 999 : 16,
      lip: 4,
    },
    lg: {
      py: 14,
      px: label ? 24 : 16,
      fontSize: 15,
      iconSize: 19,
      radius: shape === 'pill' ? 999 : 18,
      lip: 5,
    },
    xl: {
      py: 17,
      px: label ? 28 : 18,
      fontSize: 16,
      iconSize: 21,
      radius: shape === 'pill' ? 999 : 22,
      lip: 5,
    },
  }[size];

  const isDown = pressed && !disabled && !reduceMotion;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPressIn={() => {
        setPressed(true);
        playSound('tap');
      }}
      onPressOut={() => setPressed(false)}
      onPress={onPress}
      style={[
        {
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          justifyContent: 'center',
          minHeight: 44,
          minWidth: 44,
          opacity: disabled ? 0.45 : 1,
          maxWidth: '100%',
        },
        Platform.OS === 'web'
          ? ({ cursor: disabled ? 'not-allowed' : 'pointer', userSelect: 'none' } as ViewStyle)
          : null,
        style,
      ]}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          minHeight: 44,
          minWidth: 44,
          backgroundColor: resolved.bg,
          paddingTop: metrics.py + (resolved.hasLip && isDown ? metrics.lip - 0.5 : 0),
          paddingBottom: metrics.py,
          paddingHorizontal: metrics.px,
          borderRadius: metrics.radius,
          borderWidth: resolved.hasLip ? 1.5 : 0,
          borderColor: resolved.border,
          borderBottomWidth: resolved.hasLip ? (isDown ? 1.5 : metrics.lip + 1) : 0,
          borderBottomColor: resolved.deep,
          overflow: 'hidden',
        }}
      >
        {/* Subtle matte cardstock top edge bevel (non-glossy) */}
        {resolved.hasLip && tone !== 'surface' ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 1.5,
              backgroundColor: 'rgba(255,255,255,0.14)',
            }}
          />
        ) : null}
        {icon ? <Ionicons name={icon} size={metrics.iconSize} color={resolved.fg} /> : null}
        {label ? (
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: metrics.fontSize,
              color: resolved.fg,
              letterSpacing: -0.1,
              flexShrink: 1,
              textAlign: 'center',
            }}
          >
            {label}
          </Text>
        ) : null}
        {iconRight ? (
          <Ionicons name={iconRight} size={metrics.iconSize} color={resolved.fg} />
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * Sculpted tactile studio card plaque with deliberate depth, crisp rim, and optional spring press.
 */
export function TactileCard({
  children,
  variant = 'raised',
  tintBg,
  accentColor,
  onPress,
  style,
  containerStyle,
}: {
  children: React.ReactNode;
  variant?: 'raised' | 'hero' | 'inset' | 'darkStage' | 'tinted';
  tintBg?: string;
  accentColor?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const { palette } = useWorldTheme();
  const { reduceMotion } = useRebootFX();
  const [scale] = useState(() => new Animated.Value(1));

  const isDarkStage = variant === 'darkStage';
  const bg =
    tintBg ??
    (isDarkStage
      ? palette.darkStage
      : variant === 'inset'
        ? palette.surfaceSubtle
        : palette.surface);

  const radius = variant === 'hero' ? 30 : variant === 'inset' ? 20 : 24;
  const borderColor = isDarkStage
    ? palette.darkStageBorder
    : accentColor
      ? `${accentColor}48`
      : palette.border;

  const webShadow: ViewStyle =
    Platform.OS === 'web'
      ? {
          boxShadow:
            variant === 'inset'
              ? 'none'
              : isDarkStage || palette.isDark
                ? '0 14px 36px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.08)'
                : variant === 'hero'
                  ? '0 18px 46px rgba(24,22,32,0.085), 0 2px 0 rgba(24,22,32,0.05)'
                  : '0 8px 24px rgba(24,22,32,0.055), 0 2px 0 rgba(24,22,32,0.04)',
        }
      : {};

  const cardStyle: ViewStyle = {
    backgroundColor: bg,
    borderRadius: radius,
    borderWidth: variant === 'inset' ? 1 : 1.5,
    borderColor,
    ...(variant === 'raised' && !isDarkStage && !palette.isDark
      ? {
          borderBottomWidth: 3.5,
          borderBottomColor: accentColor ? `${accentColor}44` : palette.lipNeutral,
        }
      : {}),
    ...(variant === 'raised' && !isDarkStage && palette.isDark
      ? { borderBottomWidth: 3, borderBottomColor: '#0A0910' }
      : {}),
    ...webShadow,
  };

  if (!onPress) {
    return <View style={[cardStyle, containerStyle, style]}>{children}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[containerStyle, Platform.OS === 'web' ? { cursor: 'pointer' } : null]}
      onPressIn={() => {
        if (reduceMotion) return;
        Animated.spring(scale, {
          toValue: 0.982,
          tension: 340,
          friction: 22,
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      }}
      onPressOut={() => {
        if (reduceMotion) return;
        Animated.spring(scale, {
          toValue: 1,
          tension: 260,
          friction: 16,
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      }}
    >
      <Animated.View style={[cardStyle, { transform: reduceMotion ? [] : [{ scale }] }, style]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

/**
 * Matte faceted architectural progress track (zero plastic gloss).
 * Uses subtle folded-paper tonal banding rather than shiny specular streaks.
 */
export function GlossyProgressBar({
  ratio,
  color,
  trackColor,
  height = 12,
  style,
}: {
  ratio: number;
  color: string;
  trackColor?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useWorldTheme();
  const clamped = Math.max(0, Math.min(1, ratio));
  const pct = clamped === 0 ? 0 : Math.max(6, Math.round(clamped * 100));

  return (
    <View
      style={[
        {
          height,
          borderRadius: 999,
          backgroundColor:
            trackColor ?? (palette.isDark ? 'rgba(243,233,210,0.09)' : 'rgba(28,26,36,0.08)'),
          overflow: 'hidden',
          width: '100%',
        },
        style,
      ]}
    >
      {pct > 0 ? (
        <View
          style={{
            width: `${pct}%`,
            height: '100%',
            borderRadius: 999,
            backgroundColor: color,
            overflow: 'hidden',
            justifyContent: 'flex-end',
          }}
        >
          {/* Matte folded shadow edge along lower third for cardstock depth */}
          <View
            style={{
              height: Math.max(2, Math.round(height * 0.28)),
              width: '100%',
              backgroundColor: 'rgba(0,0,0,0.14)',
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

/**
 * Architectural low-poly ridge crest accent (replaces generic SaaS squiggles).
 */
export function SuperSquiggle({
  color,
  width = 96,
  height = 10,
  variant = 'wave',
}: {
  color: string;
  width?: number;
  height?: number;
  variant?: 'wave' | 'zigzag' | 'loop';
}) {
  if (variant === 'zigzag') {
    return (
      <Svg width={width} height={height} viewBox="0 0 96 10" fill="none">
        <Polygon points="0,10 14,1 28,10" fill={color} />
        <Polygon points="14,1 28,10 22,10" fill="rgba(0,0,0,0.18)" />
        <Polygon points="24,10 42,2 60,10" fill={color} opacity={0.55} />
        <Polygon points="54,10 68,4 82,10" fill={color} opacity={0.28} />
      </Svg>
    );
  }

  return (
    <Svg width={width} height={height} viewBox="0 0 96 10" fill="none">
      {/* Crisp Monument-Valley faceted ridge trio */}
      <Polygon points="0,10 16,1 32,10" fill={color} />
      <Polygon points="16,1 32,10 21,10" fill="rgba(0,0,0,0.16)" />
      <Polygon points="28,10 48,3 66,10" fill={color} opacity={0.52} />
      <Polygon points="48,3 66,10 55,10" fill="rgba(0,0,0,0.12)" />
      <Polygon points="62,10 78,5 94,10" fill={color} opacity={0.26} />
    </Svg>
  );
}

/**
 * Precision sculptural circular progress ring with crisp tabular center display.
 */
export function StudioRing({
  size = 112,
  strokeWidth = 10,
  progress,
  color,
  colorEnd,
  trackColor,
  label,
  sublabel,
  darkText,
}: {
  size?: number;
  strokeWidth?: number;
  progress: number;
  color: string;
  colorEnd?: string;
  trackColor?: string;
  label?: string;
  sublabel?: string;
  darkText?: boolean;
}) {
  const { palette } = useWorldTheme();
  const uid = useId().replace(/:/g, '');
  const clamped = Math.max(0, Math.min(1, progress));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamped);
  const textColor = darkText === true ? '#FFFFFF' : darkText === false ? palette.ink : palette.ink;
  const subColor = darkText === true ? 'rgba(255,255,255,0.62)' : palette.inkMuted;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Defs>
          <SvgGradient id={`ring-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={color} />
            <Stop offset="100%" stopColor={colorEnd ?? color} />
          </SvgGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={trackColor ?? (palette.isDark ? 'rgba(255,255,255,0.1)' : 'rgba(24,22,32,0.08)')}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={`url(#ring-${uid})`}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          fill="none"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {label ? (
        <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
          <View
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 6,
            }}
          >
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: Math.max(13, Math.round(size * 0.2)),
                color: textColor,
                letterSpacing: -0.5,
              }}
              numberOfLines={1}
            >
              {label}
            </Text>
            {sublabel ? (
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: Math.max(9, Math.round(size * 0.095)),
                  color: subColor,
                  marginTop: 1,
                  textTransform: 'uppercase',
                  letterSpacing: 0.4,
                }}
                numberOfLines={1}
              >
                {sublabel}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Atoms + Duolingo hybrid interactive check-in button:
 * Supports BOTH instant single tap AND satisfying press-and-hold fill!
 */
export function RitualCheckButton({
  done,
  progressLabel,
  color,
  onComplete,
  onUndo,
  compact,
}: {
  done: boolean;
  progressLabel: string;
  color: string;
  onComplete: () => void;
  onUndo?: () => void;
  compact?: boolean;
}) {
  const { palette } = useWorldTheme();
  const { playSound, reduceMotion } = useRebootFX();
  const [pressed, setPressed] = useState(false);
  const [bounce] = useState(() => new Animated.Value(1));
  const doneFg = pickOnFillInk(color);
  const brightDone = doneFg !== '#FFFFFF';

  const fire = () => {
    if (!reduceMotion)
      Animated.sequence([
        Animated.spring(bounce, {
          toValue: 0.97,
          tension: 380,
          friction: 20,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.spring(bounce, {
          toValue: 1,
          tension: 260,
          friction: 16,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    onComplete();
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, width: '100%' }}>
      {done && onUndo ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            playSound('tap');
            onUndo();
          }}
          accessibilityLabel="Undo check-in"
          style={[
            {
              width: 44,
              height: compact ? 44 : 46,
              flexShrink: 0,
              borderRadius: 14,
              backgroundColor: palette.surfaceSubtle,
              borderWidth: 1.5,
              borderColor: palette.borderStrong,
              borderBottomWidth: 3.5,
              borderBottomColor: palette.lipNeutral,
              alignItems: 'center',
              justifyContent: 'center',
            },
            Platform.OS === 'web' ? { cursor: 'pointer' } : null,
          ]}
        >
          <Ionicons name="arrow-undo" size={16} color={palette.inkSoft} />
        </Pressable>
      ) : null}

      <Animated.View style={{ flex: 1, minWidth: 0, transform: [{ scale: bounce }] }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={done ? 'Completed' : progressLabel}
          accessibilityState={{ checked: done }}
          onPressIn={() => setPressed(!reduceMotion)}
          onPressOut={() => setPressed(false)}
          onPress={fire}
          style={[Platform.OS === 'web' ? { cursor: 'pointer', userSelect: 'none' } : null]}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 7,
              minHeight: compact ? 44 : 46,
              paddingTop: pressed ? 3 : 0,
              paddingHorizontal: 12,
              borderRadius: 15,
              backgroundColor: done ? color : palette.surfaceSubtle,
              borderWidth: 1.5,
              borderColor: done ? 'rgba(0,0,0,0.18)' : palette.borderStrong,
              borderBottomWidth: pressed ? 1.5 : 4.5,
              borderBottomColor: done ? 'rgba(0,0,0,0.28)' : palette.lipNeutral,
            }}
          >
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 999,
                backgroundColor: done
                  ? brightDone
                    ? 'rgba(28,26,36,0.14)'
                    : 'rgba(255,255,255,0.25)'
                  : color,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name={done ? 'checkmark' : 'add'} size={14} color={doneFg} />
            </View>
            <Text
              style={{
                fontFamily: DISPLAY_FONT,
                fontWeight: '800',
                fontSize: compact ? 13 : 14,
                color: done ? doneFg : palette.ink,
                flexShrink: 1,
                textAlign: 'center',
              }}
            >
              {done ? (compact ? 'Done' : 'Completed') : progressLabel}
            </Text>
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

/**
 * Checker-inspired 21-day tactile color-graded heatmap matrix (3 crisp rows of 7 days).
 */
export function HabitMatrixStrip({
  ratios,
  color,
  columns = 7,
}: {
  ratios: number[];
  color: string;
  columns?: number;
}) {
  const { palette } = useWorldTheme();
  const emptyBg = palette.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(24,22,32,0.08)';
  const rows: number[][] = [];
  for (let i = 0; i < ratios.length; i += columns) {
    rows.push(ratios.slice(i, i + columns));
  }

  return (
    <View style={{ gap: 6 }}>
      {rows.map((row, rowIdx) => (
        <View key={rowIdx} style={{ flexDirection: 'row', gap: 6 }}>
          {row.map((r, colIdx) => {
            const globalIdx = rowIdx * columns + colIdx;
            const clamped = Math.max(0, Math.min(1, r));
            const alpha = clamped <= 0 ? 0 : clamped < 0.45 ? 0.38 : clamped < 0.9 ? 0.7 : 1;
            const isLast = globalIdx === ratios.length - 1;
            return (
              <View
                key={colIdx}
                style={{
                  flex: 1,
                  height: 18,
                  borderRadius: 6,
                  backgroundColor: alpha === 0 ? emptyBg : color,
                  opacity: alpha === 0 ? 1 : alpha,
                  borderWidth: isLast ? 2 : 0,
                  borderColor: isLast ? (palette.isDark ? '#FFFFFF' : palette.ink) : 'transparent',
                }}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

/**
 * Waterllama-inspired interactive liquid vessel!
 * Tap +1 Glass and watch the vibrant turquoise water rise with animated waves.
 */
export function WaterVesselWidget({
  cups,
  goalCups = 8,
  onAddCup,
  onRemoveCup,
}: {
  cups: number;
  goalCups?: number;
  onAddCup: () => void;
  onRemoveCup: () => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound, reduceMotion } = useRebootFX();
  const uid = useId().replace(/:/g, '');
  const ratio = Math.max(0, Math.min(1, cups / Math.max(1, goalCups)));
  const liquidTop = 104 - ratio * 84; // y coordinate from 104 (empty) to 20 (full)

  const [pulse] = useState(() => new Animated.Value(1));

  const handleDrink = () => {
    playSound('splash');
    if (!reduceMotion)
      Animated.sequence([
        Animated.spring(pulse, {
          toValue: 1.07,
          tension: 320,
          friction: 10,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.spring(pulse, {
          toValue: 1,
          tension: 240,
          friction: 14,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    onAddCup();
  };

  return (
    <TactileCard variant="raised" style={{ padding: 18 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 12,
        }}
      >
        <View>
          <Text
            style={{
              fontFamily: SANS_FONT,
              fontWeight: '800',
              fontSize: 11,
              color: palette.cyan,
              letterSpacing: 1,
              textTransform: 'uppercase',
            }}
          >
            HYDRATION VESSEL
          </Text>
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: 20,
              color: palette.ink,
              marginTop: 2,
            }}
          >
            {cups * 250} ml{' '}
            <Text
              style={{
                fontSize: 13,
                fontFamily: SANS_FONT,
                fontWeight: '600',
                color: palette.inkMuted,
              }}
            >
              / {goalCups * 250} ml
            </Text>
          </Text>
        </View>
        <View
          style={{
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 999,
            backgroundColor: palette.cyanSoft,
          }}
        >
          <Text
            style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 12, color: palette.cyan }}
          >
            {cups}/{goalCups} cups
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
        {/* Faceted Low-Poly Matte Hydration Carafe */}
        <Animated.View style={{ transform: [{ scale: pulse }] }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add one glass of water"
            onPress={handleDrink}
            style={Platform.OS === 'web' ? { cursor: 'pointer' } : null}
          >
            <Svg width={88} height={114} viewBox="0 0 88 114">
              <Defs>
                <ClipPath id={`cupClip-${uid}`}>
                  <Polygon points="14,14 74,14 66,98 54,106 34,106 22,98" />
                </ClipPath>
              </Defs>

              {/* Outer matte stoneware / faceted paper vessel silhouette */}
              <Polygon
                points="14,14 74,14 66,98 54,106 34,106 22,98"
                fill={palette.isDark ? '#1D2C3A' : '#EBF4F6'}
                stroke={palette.isDark ? 'rgba(130,198,218,0.4)' : '#B8D8E0'}
                strokeWidth={2}
              />

              {/* Subtle architectural side facets on empty carafe */}
              <Polygon
                points="14,14 34,14 34,106 22,98"
                fill={palette.isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.42)'}
              />
              <Polygon
                points="54,14 74,14 66,98 54,106"
                fill={palette.isDark ? 'rgba(0,0,0,0.2)' : 'rgba(20,70,88,0.06)'}
              />

              {/* Rising flat-shaded faceted water planes */}
              {ratio > 0 ? (
                <>
                  <Polygon
                    clipPath={`url(#cupClip-${uid})`}
                    points={`0,${liquidTop} 32,${liquidTop - 4} 58,${liquidTop + 3} 88,${liquidTop - 2} 88,120 0,120`}
                    fill="#26A2BD"
                  />
                  {/* Left sunlit water facet */}
                  <Polygon
                    clipPath={`url(#cupClip-${uid})`}
                    points={`0,${liquidTop} 32,${liquidTop - 4} 38,114 0,114`}
                    fill="#48BDD6"
                  />
                  {/* Right shaded water facet */}
                  <Polygon
                    clipPath={`url(#cupClip-${uid})`}
                    points={`54,${liquidTop + 2} 88,${liquidTop - 2} 88,114 52,114`}
                    fill="#197C94"
                  />
                  {/* Crisp faceted surface horizon line */}
                  <Polygon
                    clipPath={`url(#cupClip-${uid})`}
                    points={`10,${liquidTop} 32,${liquidTop - 4} 58,${liquidTop + 3} 78,${liquidTop - 1} 58,${liquidTop + 7} 32,${liquidTop + 1}`}
                    fill="#8BE0F0"
                    opacity={0.7}
                  />
                </>
              ) : null}

              {/* Minimal geometric measurement ticks along right edge */}
              <Path
                d="M60 36 L67 36 M59 56 L66 56 M58 76 L65 76"
                stroke={palette.isDark ? 'rgba(243,233,210,0.3)' : 'rgba(22,38,48,0.22)'}
                strokeWidth={1.6}
                strokeLinecap="round"
              />

              {/* Clean rim top bevel */}
              <Polygon
                points="14,14 74,14 70,19 18,19"
                fill={palette.isDark ? 'rgba(243,233,210,0.12)' : 'rgba(255,255,255,0.65)'}
              />

              {/* Celebratory mint sprig when daily hydration target is met */}
              {ratio >= 1 ? (
                <>
                  <Polygon points="44,15 33,4 40,8 45,14" fill="#46BA80" />
                  <Polygon points="44,14 55,3 50,11 44,15" fill="#2B9962" />
                </>
              ) : null}
            </Svg>
          </Pressable>
        </Animated.View>

        <View style={{ flex: 1, gap: 10 }}>
          <Text
            style={{
              fontFamily: SERIF_FONT,
              fontStyle: 'italic',
              fontSize: 14,
              color: palette.inkSoft,
              lineHeight: 20,
            }}
          >
            {cups >= goalCups
              ? 'Fully hydrated! Your focus & recovery thank you.'
              : cups === 0
                ? 'Tap the glass to pour your first cool sip of the day.'
                : `${goalCups - cups} more ${goalCups - cups === 1 ? 'glass' : 'glasses'} to top off your daily glow.`}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TactileButton
              label="+1 Glass"
              icon="water"
              tone="blue"
              customColor={palette.cyan}
              customDeep={palette.cyanDeep}
              size="sm"
              onPress={handleDrink}
            />
            {cups > 0 ? (
              <TactileButton
                icon="remove"
                accessibilityLabel="Remove one glass"
                tone="surface"
                size="sm"
                onPress={() => {
                  playSound('tap');
                  onRemoveCup();
                }}
              />
            ) : null}
          </View>
        </View>
      </View>
    </TactileCard>
  );
}

/**
 * Expressive editorial header for every studio screen.
 */
export function StudioHeader({
  kicker,
  kickerColor,
  title,
  subtitle,
  squiggleColor,
  rightSlot,
}: {
  kicker?: string;
  kickerColor?: string;
  title: string;
  subtitle?: string;
  squiggleColor?: string;
  rightSlot?: React.ReactNode;
}) {
  const { palette } = useWorldTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 10,
        marginBottom: 12,
      }}
    >
      <View style={{ flexShrink: 1, maxWidth: '100%' }}>
        {kicker ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 4 }}>
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 99,
                backgroundColor: kickerColor ?? palette.inkSoft,
              }}
            />
            <Text
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '800',
                fontSize: 11,
                letterSpacing: 1.2,
                textTransform: 'uppercase',
                color: kickerColor ?? palette.inkSoft,
                flexShrink: 1,
              }}
            >
              {kicker}
            </Text>
          </View>
        ) : null}
        <Text
          accessibilityRole="header"
          style={{
            ...STUDIO_TYPE.title,
            letterSpacing: -0.5,
            color: palette.ink,
          }}
        >
          {title}
        </Text>
        {squiggleColor ? (
          <View style={{ marginTop: 3 }}>
            <SuperSquiggle color={squiggleColor} width={104} height={11} />
          </View>
        ) : null}
        {subtitle ? (
          <Text
            style={{
              fontFamily: SERIF_FONT,
              fontStyle: 'italic',
              fontSize: 15,
              color: palette.inkSoft,
              marginTop: 5,
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {rightSlot ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          {rightSlot}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Tactile filter chip pill.
 */
export function FilterChip({
  label,
  active,
  accent,
  count,
  disabled,
  onPress,
}: {
  label: string;
  active: boolean;
  accent: string;
  count?: number;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();
  const activeInk = pickOnFillInk(accent);
  const activeCountBg =
    activeInk === '#FFFFFF' ? 'rgba(16, 14, 24, 0.42)' : 'rgba(255, 255, 255, 0.42)';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={typeof count === 'number' ? `${label} (${count})` : label}
      disabled={disabled}
      accessibilityState={{ selected: active, disabled }}
      {...pressedProps(active)}
      onPress={() => {
        playSound('tap');
        onPress();
      }}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          minHeight: 44,
          minWidth: 44,
          maxWidth: '100%',
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderRadius: 999,
          backgroundColor: active ? accent : palette.surface,
          borderWidth: 1.5,
          borderColor: active ? accent : palette.border,
          borderBottomWidth: active ? 3.5 : 2.5,
          borderBottomColor: active ? 'rgba(0,0,0,0.22)' : palette.lipNeutral,
        },
        Platform.OS === 'web' ? { cursor: 'pointer', userSelect: 'none' } : null,
      ]}
    >
      <Text
        style={{
          ...STUDIO_TYPE.label,
          flexShrink: 1,
          textAlign: 'center',
          color: active ? activeInk : palette.inkSoft,
        }}
      >
        {label}
      </Text>
      {typeof count === 'number' ? (
        <View
          style={{
            paddingHorizontal: 6,
            paddingVertical: 1,
            borderRadius: 99,
            backgroundColor: active ? activeCountBg : palette.surfaceSubtle,
          }}
        >
          <Text
            style={{
              fontFamily: MONO_FONT,
              fontWeight: '800',
              fontSize: 11,
              color: active ? activeInk : palette.inkMuted,
            }}
          >
            {count}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * Animated pulsing equalizer bars for live Focus soundscapes.
 */
export function LiveSoundBars({ active, color }: { active: boolean; color: string }) {
  const { reduceMotion } = useRebootFX();
  const [bars] = useState(() => [
    new Animated.Value(0.35),
    new Animated.Value(0.65),
    new Animated.Value(0.45),
    new Animated.Value(0.8),
  ]);

  useEffect(() => {
    if (!active || reduceMotion) {
      bars.forEach((b, index) => b.setValue(active ? (index % 2 === 0 ? 0.5 : 0.85) : 0.25));
      return;
    }
    const anims = bars.map((val, idx) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: 0.95,
            duration: 320 + idx * 110,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: Platform.OS !== 'web',
          }),
          Animated.timing(val, {
            toValue: 0.22,
            duration: 290 + idx * 95,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: Platform.OS !== 'web',
          }),
        ]),
      ),
    );
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, [active, bars, reduceMotion]);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 18 }}>
      {bars.map((val, i) => (
        <Animated.View
          key={i}
          style={{
            width: 3.5,
            height: 16,
            borderRadius: 99,
            backgroundColor: color,
            transform: [{ scaleY: val }],
          }}
        />
      ))}
    </View>
  );
}

export function KickerLabel({
  children,
  color,
  style,
}: {
  children: React.ReactNode;
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  const { palette } = useWorldTheme();
  return (
    <Text
      style={[
        {
          fontFamily: SANS_FONT,
          fontWeight: '800',
          fontSize: 11,
          letterSpacing: 1.1,
          textTransform: 'uppercase',
          color: color ?? palette.inkMuted,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
