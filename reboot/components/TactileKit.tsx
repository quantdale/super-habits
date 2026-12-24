import React, { useEffect, useId, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useTextScale } from '@/core/ui/useTextScale';
import { pressedProps } from '@/reboot/components/pressedProps';
import { Ionicons } from '@expo/vector-icons';
import Svg, { ClipPath, Defs, Path, Polygon } from 'react-native-svg';
import {
  STUDIO_LAYOUT,
  STUDIO_RADIUS,
  STUDIO_TYPE,
  iconWell,
  mixHex,
  pickOnFillInk,
  useWorldTheme,
} from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';

export type StudioIconName = keyof typeof Ionicons.glyphMap;

/** `ink` is the main action, `surface` a second one, `ghost` a quiet one. */
export type TactileButtonTone = 'ink' | 'surface' | 'ghost' | 'danger';

const BUTTON_SIZE = {
  sm: { height: 44, px: 16, icon: 18, gap: 6 },
  md: { height: 48, px: 20, icon: 19, gap: 8 },
  lg: { height: 56, px: 24, icon: 21, gap: 8 },
  xl: { height: 60, px: 28, icon: 22, gap: 10 },
} as const;

/** Flat pill button. A press answers with a small dip and a tap sound. */
export function TactileButton({
  label,
  icon,
  iconRight,
  onPress,
  tone = 'ink',
  customColor,
  size = 'md',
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
  /** Fill for a button that sits on a coloured block. */
  customColor?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  fullWidth?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useWorldTheme();
  const { playSound, reduceMotion } = useRebootFX();
  const [pressed, setPressed] = useState(false);

  const colors = customColor
    ? { bg: customColor, fg: pickOnFillInk(customColor) }
    : {
        ink: { bg: palette.cta, fg: palette.onCta },
        surface: { bg: palette.surfaceSubtle, fg: palette.ink },
        ghost: { bg: 'transparent', fg: palette.inkSoft },
        danger: { bg: palette.alert, fg: pickOnFillInk(palette.alert) },
      }[tone];
  const metrics = BUTTON_SIZE[size];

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
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: metrics.gap,
          minHeight: metrics.height,
          minWidth: metrics.height,
          maxWidth: '100%',
          paddingHorizontal: label ? metrics.px : 0,
          paddingVertical: 8,
          borderRadius: STUDIO_RADIUS.pill,
          backgroundColor: colors.bg,
          opacity: disabled ? 0.42 : 1,
          transform: pressed && !disabled && !reduceMotion ? [{ scale: 0.97 }] : [],
        },
        Platform.OS === 'web'
          ? ({
              cursor: disabled ? 'not-allowed' : 'pointer',
              userSelect: 'none',
              transitionProperty: 'transform',
              transitionDuration: reduceMotion ? '0s' : '120ms',
            } as ViewStyle)
          : null,
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={metrics.icon} color={colors.fg} /> : null}
      {label ? (
        <Text
          style={{
            ...STUDIO_TYPE.label,
            fontSize: size === 'sm' ? 14 : 16,
            lineHeight: size === 'sm' ? 19 : 21,
            fontWeight: '700',
            letterSpacing: -0.15,
            color: colors.fg,
            flexShrink: 1,
            textAlign: 'center',
          }}
        >
          {label}
        </Text>
      ) : null}
      {iconRight ? <Ionicons name={iconRight} size={metrics.icon} color={colors.fg} /> : null}
    </Pressable>
  );
}

/** Flat surface. Colour and space separate it from the page, never a border or a shadow. */
export function TactileCard({
  children,
  variant = 'raised',
  tintBg,
  onPress,
  accessibilityLabel,
  style,
  containerStyle,
}: {
  children: React.ReactNode;
  /** `hero` is a dialog's own page, `raised` a card on the page, `inset` a well inside a card. */
  variant?: 'raised' | 'hero' | 'inset';
  tintBg?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const { palette } = useWorldTheme();
  const { reduceMotion } = useRebootFX();
  const cardStyle: ViewStyle = {
    backgroundColor:
      tintBg ??
      { hero: palette.bg, raised: palette.surface, inset: palette.surfaceSubtle }[variant],
    borderRadius: { hero: STUDIO_RADIUS.block, raised: STUDIO_RADIUS.card, inset: 18 }[variant],
  };

  if (!onPress) {
    return <View style={[cardStyle, containerStyle, style]}>{children}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      cssInterop={false}
      style={({ pressed }) => [
        cardStyle,
        containerStyle,
        style,
        pressed && !reduceMotion ? { transform: [{ scale: 0.985 }] } : null,
        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
      ]}
    >
      {children}
    </Pressable>
  );
}

/** Flat progress track. */
export function ProgressBar({
  ratio,
  color,
  trackColor,
  height = 8,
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
  return (
    <View
      style={[
        {
          height,
          borderRadius: height / 2,
          backgroundColor: trackColor ?? palette.borderStrong,
          overflow: 'hidden',
          width: '100%',
        },
        style,
      ]}
    >
      {clamped > 0 ? (
        <View
          style={{
            width: `${Math.max(4, Math.round(clamped * 100))}%`,
            height: '100%',
            borderRadius: height / 2,
            backgroundColor: color,
          }}
        />
      ) : null}
    </View>
  );
}

/** One piece per step, so progress can be counted as well as seen. */
export function SegmentBar({
  total,
  filled,
  color,
  height = 8,
  gap = 4,
  style,
}: {
  total: number;
  filled: number;
  color: string;
  height?: number;
  gap?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View aria-hidden style={[{ flexDirection: 'row', gap }, style]}>
      {Array.from({ length: total }, (_, index) => (
        <View
          key={index}
          style={{
            flex: 1,
            height,
            borderRadius: height / 2,
            backgroundColor: color,
            opacity: index < filled ? 1 : 0.16,
          }}
        />
      ))}
    </View>
  );
}

/** Tinted square that carries a row's icon. */
export function IconTile({
  icon,
  color,
  size = 48,
  children,
}: {
  icon?: StudioIconName;
  color: string;
  size?: number;
  children?: React.ReactNode;
}) {
  const { palette } = useWorldTheme();
  const well = iconWell(color, palette);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.32),
        backgroundColor: well.bg,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {icon ? <Ionicons name={icon} size={Math.round(size * 0.48)} color={well.fg} /> : children}
    </View>
  );
}

/** Heading of a list, with an optional quiet detail or a link to the studio that owns it. */
export function SectionHeading({
  title,
  detail,
  onPress,
  linkLabel,
  style,
}: {
  title: string;
  detail?: React.ReactNode;
  onPress?: () => void;
  linkLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useWorldTheme();
  const trailing =
    typeof detail === 'string' ? (
      <Text style={[STUDIO_TYPE.label, { color: palette.inkSoft }]}>{detail}</Text>
    ) : (
      detail
    );
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          columnGap: 12,
          minHeight: STUDIO_LAYOUT.target,
        },
        style,
      ]}
    >
      <Text
        accessibilityRole="header"
        style={[STUDIO_TYPE.section, { flexShrink: 1, color: palette.ink }]}
      >
        {title}
      </Text>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={linkLabel ?? title}
          onPress={onPress}
          style={[
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              minHeight: STUDIO_LAYOUT.target,
              minWidth: STUDIO_LAYOUT.target,
              justifyContent: 'flex-end',
            },
            Platform.OS === 'web' ? { cursor: 'pointer' } : null,
          ]}
        >
          {trailing}
          <Ionicons name="chevron-forward" size={16} color={palette.inkSoft} />
        </Pressable>
      ) : (
        trailing
      )}
    </View>
  );
}

/** The last days as squares, stronger the more of the target was reached. */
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
  const emptyBg = palette.isDark ? 'rgba(255,255,255,0.1)' : 'rgba(24,22,32,0.08)';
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
                  height: 26,
                  borderRadius: 8,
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

/** Water for the day. The carafe fills by one glass, 250 ml, at a time. */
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
  const textScale = useTextScale();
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
    <TactileCard
      tintBg={palette.sky}
      style={{
        paddingVertical: 14,
        paddingHorizontal: 16,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 8,
      }}
    >
      <View
        style={{
          flex: 1,
          // The vessel and its gap, then room for the longest word.
          minWidth: 64 + 84 * textScale,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
        }}
      >
        {/* Tapping the carafe is a shortcut for the labelled button beside it. */}
        <Animated.View style={{ transform: [{ scale: pulse }] }}>
          <Pressable
            aria-hidden
            focusable={false}
            // Pressable ignores `focusable` on web and would add an unnamed Tab stop.
            {...(Platform.OS === 'web' ? { tabIndex: -1 as const } : null)}
            disabled={cups >= 20}
            onPress={handleDrink}
            style={Platform.OS === 'web' ? { cursor: 'pointer' } : null}
          >
            <Svg width={52} height={68} viewBox="0 0 88 114">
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

        <View accessibilityLiveRegion="polite" style={{ flex: 1 }}>
          <Text style={{ ...STUDIO_TYPE.name, color: palette.skyInk }}>Water</Text>
          <Text style={{ ...STUDIO_TYPE.label, color: palette.skySoft }}>
            {cups} of {goalCups} glasses
          </Text>
          <Text style={{ ...STUDIO_TYPE.label, color: palette.skySoft }}>
            {(cups * 250).toLocaleString()} ml
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' }}>
        <TactileButton
          icon="remove"
          accessibilityLabel="Remove one glass"
          customColor={mixHex(palette.skyInk, palette.sky, 0.1)}
          size="sm"
          disabled={cups === 0}
          onPress={onRemoveCup}
        />
        <TactileButton
          label="Glass"
          icon="add"
          accessibilityLabel="Add one glass of water"
          size="sm"
          disabled={cups >= 20}
          onPress={handleDrink}
        />
      </View>
    </TactileCard>
  );
}

/** Quiet filter: the chosen one is filled. `choice` is the stronger form used to pick a value. */
export function FilterChip({
  label,
  active,
  count,
  disabled,
  choice = false,
  accessibilityLabel = label,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  active: boolean;
  count?: number;
  disabled?: boolean;
  choice?: boolean;
  onPress: () => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();
  const ink = choice && active ? palette.onCta : active ? palette.ink : palette.inkSoft;
  const background = active
    ? choice
      ? palette.cta
      : palette.surfaceSubtle
    : choice
      ? palette.fill
      : 'transparent';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        typeof count === 'number' ? `${accessibilityLabel} (${count})` : accessibilityLabel
      }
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
          minWidth: 52,
          maxWidth: '100%',
          paddingHorizontal: 16,
          paddingVertical: 8,
          borderRadius: STUDIO_RADIUS.pill,
          backgroundColor: background,
          opacity: disabled ? 0.5 : 1,
        },
        Platform.OS === 'web' ? { cursor: 'pointer', userSelect: 'none' } : null,
      ]}
    >
      <Text style={{ ...STUDIO_TYPE.label, flexShrink: 1, textAlign: 'center', color: ink }}>
        {label}
      </Text>
      {typeof count === 'number' ? (
        <Text
          style={{
            ...STUDIO_TYPE.label,
            fontWeight: '500',
            fontVariant: ['tabular-nums'],
            color: choice && active ? palette.onCta : palette.inkSoft,
          }}
        >
          {count}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Moving bars beside a sound that is playing. */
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

/** Quiet label above a field or a group. */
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
    <Text style={[STUDIO_TYPE.label, { color: color ?? palette.inkSoft }, style]}>{children}</Text>
  );
}
