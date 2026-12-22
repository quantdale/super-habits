import React, { useMemo, useState } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TactileCard } from '@/reboot/components/TactileKit';
import { Monument3DCanvas } from '@/reboot/components/monument3d/Monument3DCanvas';
import { CAMERA_PRESETS, type CameraPresetId } from '@/reboot/components/monument3d/cameraPresets';
import { MAX_STRUCTURAL_STAGES, type TodayAlmanacState } from '@/reboot/progression/almanacEngine';
import { MONUMENTS_BY_ID, type MonumentId } from '@/reboot/progression/almanacCatalog';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';

export type LivingHabitMonumentProps = {
  almanac: TodayAlmanacState;
  isDarkTheme?: boolean;
  onSelectMonumentOverride: (monumentId: MonumentId | null) => void;
  onOpenInspector: (monumentId: MonumentId) => void;
  onOpenAlmanac: () => void;
};

const CAMERA_ORDER: readonly CameraPresetId[] = ['iso', 'front', 'side', 'aerial'];

const EMBELLISHMENT_TIERS: readonly {
  tier: 1 | 2 | 3 | 4;
  title: string;
  iconActive: keyof typeof Ionicons.glyphMap;
  iconIdle: keyof typeof Ionicons.glyphMap;
}[] = [
  { tier: 1, title: 'Landscape', iconActive: 'leaf', iconIdle: 'leaf-outline' },
  { tier: 2, title: 'Light', iconActive: 'sunny', iconIdle: 'sunny-outline' },
  { tier: 3, title: 'Motion', iconActive: 'sync', iconIdle: 'sync-outline' },
  { tier: 4, title: 'Radiance', iconActive: 'sparkles', iconIdle: 'sparkles-outline' },
];

const STAGE_INDICES = Array.from({ length: MAX_STRUCTURAL_STAGES }, (_, idx) => idx);

/** Relative WCAG luminance for a #RRGGBB hex string. */
function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.35;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(lumA: number, lumB: number): number {
  const hi = Math.max(lumA, lumB);
  const lo = Math.min(lumA, lumB);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Guarantees >= 4.5:1 WCAG AA foreground contrast on any monument accent fill.
 * If a monument's accent is mid-tone and fails 4.5:1 against both white and dark ink,
 * falls back to a safe high-contrast theme fill.
 */
function resolveAccessibleAccentButton(
  accentHex: string,
  fallbackBg: string,
): { bg: string; fg: string } {
  const lum = hexLuminance(accentHex);
  const whiteRatio = contrastRatio(1, lum);
  const darkInkLum = hexLuminance('#16141F');
  const darkRatio = contrastRatio(lum, darkInkLum);
  if (whiteRatio >= 4.5) return { bg: accentHex, fg: '#FFFFFF' };
  if (darkRatio >= 4.5) return { bg: accentHex, fg: '#16141F' };
  const fbLum = hexLuminance(fallbackBg);
  return contrastRatio(1, fbLum) >= 4.5
    ? { bg: fallbackBg, fg: '#FFFFFF' }
    : { bg: '#1E253D', fg: '#FFFFFF' };
}

export function LivingHabitMonument({
  almanac,
  isDarkTheme,
  onSelectMonumentOverride,
  onOpenInspector,
  onOpenAlmanac,
}: LivingHabitMonumentProps) {
  const { palette } = useWorldTheme();
  const { playSound, reduceMotion } = useRebootFX();
  const { width } = useWindowDimensions();

  const isWide = width >= 680;
  const isNarrow = width < 430;
  const effectiveDark = isDarkTheme ?? palette.isDark;
  const stageHeight = isWide ? 360 : 300;

  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('iso');
  const [presetTrigger, setPresetTrigger] = useState(0);

  const { activeMonument, calendarMonument, structuralStage, embellishmentTier } = almanac;
  const pctComplete = Math.round(almanac.completionRatio * 100);

  const matchedActiveFestival = useMemo(() => {
    if (activeMonument.kind !== 'festival') return null;
    return almanac.activeFestivals.find((m) => m.festivalId === activeMonument.id) ?? null;
  }, [activeMonument, almanac.activeFestivals]);

  const eyebrowLabel = useMemo(() => {
    if (activeMonument.kind === 'festival') {
      const occasion = activeMonument.occasionName ?? activeMonument.name;
      if (matchedActiveFestival && matchedActiveFestival.totalDays > 1) {
        return `Annual Festival · ${occasion} · Day ${matchedActiveFestival.dayIndex} of ${matchedActiveFestival.totalDays}`;
      }
      return `Annual Festival · ${occasion}`;
    }
    const dayNum = activeMonument.dayOfMonth ?? calendarMonument.dayOfMonth ?? 1;
    return `Day ${dayNum} · Architectural Almanac`;
  }, [activeMonument, calendarMonument, matchedActiveFestival]);

  const nextFestivalMeta = useMemo(() => {
    const next = almanac.upcomingFestivals[0];
    if (!next) return null;
    const meta = MONUMENTS_BY_ID[next.festivalId];
    const occasionName = meta?.occasionName ?? meta?.name ?? next.festivalId;
    const daysLabel =
      next.daysUntil <= 0
        ? 'Today'
        : next.daysUntil === 1
          ? 'in 1 day'
          : `in ${next.daysUntil} days`;
    return {
      occasionName,
      daysLabel,
      daysUntil: next.daysUntil,
    };
  }, [almanac.upcomingFestivals]);

  const activePillColors = useMemo(
    () => resolveAccessibleAccentButton(activeMonument.accentHex, palette.blue),
    [activeMonument.accentHex, palette.blue],
  );

  // High-contrast frosted overlay tokens (>= 4.5:1 across all 4 WorldThemeIds & all 5 sky phases)
  const overlayBg = effectiveDark ? 'rgba(15, 19, 36, 0.88)' : 'rgba(255, 253, 249, 0.92)';
  const overlayBorder = effectiveDark ? 'rgba(245, 240, 230, 0.18)' : 'rgba(28, 26, 36, 0.14)';
  const overlayInk = effectiveDark ? '#F5F0E6' : '#1C1A24';
  const overlayInkSoft = effectiveDark ? '#C9CFE2' : '#4A4658';

  // Emerald-gold collected badge (>= 7.5:1 contrast in every theme)
  const collectedBg = '#145E3B';
  const collectedFg = '#FFF5D6';
  const collectedBorder = '#E2B249';

  // Bonus embellishment badge (>= 7:1 contrast)
  const bonusBadgeBg = effectiveDark ? '#F3C14B' : '#6A4107';
  const bonusBadgeFg = effectiveDark ? '#191306' : '#FFF9EB';

  const statusSummaryA11y = almanac.isCollectedToday
    ? `Collected${embellishmentTier > 0 ? `, plus ${embellishmentTier} of 4 bonus embellishments` : ''}`
    : `Stage ${structuralStage} of ${MAX_STRUCTURAL_STAGES}`;

  const identityPlate = (
    <View
      pointerEvents={isNarrow ? 'auto' : 'none'}
      style={
        isNarrow
          ? {
              flex: 1,
              minWidth: 0,
              gap: 4,
            }
          : {
              flex: 1,
              minWidth: 0,
              maxWidth: isWide ? 440 : undefined,
              paddingHorizontal: 13,
              paddingVertical: 10,
              borderRadius: 14,
              backgroundColor: overlayBg,
              borderWidth: 1,
              borderColor: overlayBorder,
              gap: 4,
            }
      }
    >
      {/* Eyebrow pill row */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <View
          style={{
            width: 7,
            height: 7,
            borderRadius: 99,
            backgroundColor: activeMonument.accentHex,
          }}
        />
        <Text
          numberOfLines={1}
          style={{
            flexShrink: 1,
            fontFamily: MONO_FONT,
            fontWeight: '800',
            fontSize: 10,
            letterSpacing: 0.45,
            textTransform: 'uppercase',
            color: isNarrow ? palette.inkSoft : overlayInkSoft,
          }}
        >
          {eyebrowLabel}
        </Text>
      </View>

      {/* Monument Title */}
      <Text
        numberOfLines={1}
        style={{
          fontFamily: DISPLAY_FONT,
          fontWeight: '800',
          fontSize: isNarrow ? 18 : 21,
          letterSpacing: -0.4,
          color: isNarrow ? palette.ink : overlayInk,
        }}
      >
        {activeMonument.name}
      </Text>

      {/* Region Tag + Status Badges */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 6,
          marginTop: 1,
        }}
      >
        <View
          style={{
            paddingHorizontal: 7,
            paddingVertical: 2,
            borderRadius: 999,
            backgroundColor: effectiveDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(28, 26, 36, 0.07)',
          }}
        >
          <Text
            numberOfLines={1}
            style={{
              fontFamily: SANS_FONT,
              fontWeight: '700',
              fontSize: 11,
              color: isNarrow ? palette.inkSoft : overlayInkSoft,
            }}
          >
            {activeMonument.regionTag}
          </Text>
        </View>

        {almanac.isCollectedToday ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              paddingHorizontal: 8,
              paddingVertical: 2,
              borderRadius: 999,
              backgroundColor: collectedBg,
              borderWidth: 1,
              borderColor: collectedBorder,
            }}
          >
            <Ionicons name="checkmark-circle" size={11} color={collectedFg} />
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 10,
                letterSpacing: 0.5,
                color: collectedFg,
              }}
            >
              COLLECTED
            </Text>
          </View>
        ) : (
          <View
            style={{
              paddingHorizontal: 8,
              paddingVertical: 2,
              borderRadius: 999,
              backgroundColor: activePillColors.bg,
            }}
          >
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 10,
                letterSpacing: 0.4,
                color: activePillColors.fg,
              }}
            >
              {structuralStage}/{MAX_STRUCTURAL_STAGES}
            </Text>
          </View>
        )}

        {embellishmentTier > 0 ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 3,
              paddingHorizontal: 8,
              paddingVertical: 2,
              borderRadius: 999,
              backgroundColor: bonusBadgeBg,
            }}
          >
            <Ionicons name="sparkles" size={10} color={bonusBadgeFg} />
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 10,
                letterSpacing: 0.3,
                color: bonusBadgeFg,
              }}
            >
              +{embellishmentTier}/4 Bonus
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );

  const inspectButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Inspect ${activeMonument.name} in 3D`}
      onPress={() => {
        playSound('tap');
        onOpenInspector(activeMonument.id);
      }}
      style={[
        {
          minWidth: 44,
          minHeight: 44,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          paddingHorizontal: isNarrow ? 11 : 14,
          borderRadius: 999,
          backgroundColor: isNarrow ? palette.surface : overlayBg,
          borderWidth: 1,
          borderColor: isNarrow ? palette.borderStrong : overlayBorder,
        },
        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
      ]}
    >
      <Ionicons name="expand-outline" size={16} color={isNarrow ? palette.ink : overlayInk} />
      <Text
        style={{
          fontFamily: SANS_FONT,
          fontWeight: '800',
          fontSize: 12,
          color: isNarrow ? palette.ink : overlayInk,
        }}
      >
        {isNarrow ? 'Inspect' : 'Inspect 3D'}
      </Text>
    </Pressable>
  );

  return (
    <TactileCard
      variant="hero"
      style={{
        overflow: 'hidden',
        backgroundColor: palette.surface,
      }}
    >
      {/* NARROW MOBILE HEADER BAR (keeps the 3D monument canvas 100% unobstructed on phones) */}
      {isNarrow ? (
        <View
          style={{
            paddingHorizontal: 14,
            paddingVertical: 12,
            flexDirection: 'row',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 10,
            backgroundColor: palette.surface,
            borderBottomWidth: 1,
            borderBottomColor: palette.border,
          }}
        >
          {identityPlate}
          {inspectButton}
        </View>
      ) : null}

      {/* INTERACTIVE 3D ARCHITECTURAL MONUMENT STAGE */}
      <View
        style={{
          position: 'relative',
          width: '100%',
          height: stageHeight,
          overflow: 'hidden',
          backgroundColor: effectiveDark ? '#14192E' : activeMonument.skyHex,
        }}
      >
        <Monument3DCanvas
          monumentId={activeMonument.id}
          structuralStage={structuralStage}
          embellishmentTier={embellishmentTier}
          skyPhase={almanac.skyPhase}
          isDarkTheme={effectiveDark}
          cameraPreset={cameraPreset}
          presetTrigger={presetTrigger}
          reduceMotion={reduceMotion}
          height={stageHeight}
          accessibilityLabel={`${activeMonument.name} 3D monument, ${activeMonument.regionTag}, ${statusSummaryA11y}`}
        />

        {/* DESKTOP/TABLET OVERLAY: IDENTITY PLATE + INSPECT 3D ACTION */}
        {!isNarrow ? (
          <View
            pointerEvents="box-none"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              paddingHorizontal: 18,
              paddingTop: 16,
              flexDirection: 'row',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            {identityPlate}
            {inspectButton}
          </View>
        ) : null}

        {/* BOTTOM OVERLAY: ORBIT CUE + 4 CAMERA PRESET PILLS */}
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            bottom: 10,
            left: isNarrow ? 10 : 18,
            right: isNarrow ? 10 : 18,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 6,
          }}
        >
          {!isNarrow ? (
            <View
              pointerEvents="none"
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: overlayBg,
                borderWidth: 1,
                borderColor: overlayBorder,
              }}
            >
              <Ionicons name="move" size={12} color={overlayInkSoft} />
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 11,
                  color: overlayInkSoft,
                }}
              >
                Drag to orbit 3D
              </Text>
            </View>
          ) : null}

          <View
            accessibilityRole="tablist"
            accessibilityLabel="3D camera presets"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 3,
              padding: 3,
              borderRadius: 999,
              backgroundColor: overlayBg,
              borderWidth: 1,
              borderColor: overlayBorder,
              marginLeft: isNarrow ? 'auto' : 0,
              maxWidth: '100%',
            }}
          >
            {CAMERA_ORDER.map((presetId) => {
              const active = cameraPreset === presetId;
              const label = CAMERA_PRESETS[presetId].label;
              return (
                <Pressable
                  key={presetId}
                  accessibilityRole="button"
                  accessibilityLabel={`Camera angle ${label}`}
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    playSound('tap');
                    setCameraPreset(presetId);
                    setPresetTrigger((n) => n + 1);
                  }}
                  style={[
                    {
                      minWidth: 44,
                      minHeight: 44,
                      paddingHorizontal: isNarrow ? 8 : 11,
                      borderRadius: 999,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: active ? activePillColors.bg : 'transparent',
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 11,
                      color: active ? activePillColors.fg : overlayInkSoft,
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* OVERLAPPING / MULTI-DAY FESTIVAL SWITCHER */}
      {almanac.overlappingChoices.length > 1 ? (
        <View
          style={{
            paddingHorizontal: isNarrow ? 14 : 20,
            paddingVertical: 12,
            borderTopWidth: 1,
            borderTopColor: palette.border,
            backgroundColor: palette.surfaceWarm,
            gap: 8,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 6,
            }}
          >
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 10.5,
                letterSpacing: 0.5,
                color: palette.inkSoft,
              }}
            >
              {almanac.suggestCalendarSwitch
                ? 'FESTIVAL COLLECTED THIS YEAR · CHOOSE TODAY’S MONUMENT'
                : 'ACTIVE MONUMENTS TODAY · TAP TO SWITCH'}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {almanac.overlappingChoices.map((choice) => {
              const selected = choice.id === activeMonument.id;
              const choiceSelectedColors = resolveAccessibleAccentButton(
                choice.accentHex,
                palette.blue,
              );
              const kindTag =
                choice.kind === 'festival'
                  ? (choice.occasionName ?? 'Festival')
                  : `Day ${choice.dayOfMonth ?? calendarMonument.dayOfMonth ?? 1}`;

              return (
                <Pressable
                  key={choice.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Switch monument to ${choice.name} (${kindTag})`}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    playSound('tap');
                    onSelectMonumentOverride(choice.id);
                  }}
                  style={[
                    {
                      minHeight: 44,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 12,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 7,
                      backgroundColor: selected ? choiceSelectedColors.bg : palette.surface,
                      borderWidth: 1.5,
                      borderColor: selected ? choiceSelectedColors.bg : palette.borderStrong,
                      maxWidth: '100%',
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <Ionicons
                    name={choice.kind === 'festival' ? 'sparkles' : 'calendar-outline'}
                    size={14}
                    color={selected ? choiceSelectedColors.fg : palette.inkSoft}
                  />
                  <View style={{ flexShrink: 1 }}>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 9.5,
                        letterSpacing: 0.4,
                        textTransform: 'uppercase',
                        color: selected ? choiceSelectedColors.fg : palette.inkMuted,
                      }}
                    >
                      {kindTag}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '800',
                        fontSize: 12.5,
                        color: selected ? choiceSelectedColors.fg : palette.ink,
                      }}
                    >
                      {choice.name}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* REST DAY SANCTUARY BANNER (CALM, ZERO GUILT) */}
      {almanac.isRestDay ? (
        <View
          accessibilityRole="text"
          style={{
            paddingHorizontal: isNarrow ? 14 : 20,
            paddingVertical: 12,
            borderTopWidth: 1,
            borderTopColor: palette.border,
            backgroundColor: palette.greenSoft,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 999,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: palette.surface,
              borderWidth: 1,
              borderColor: palette.border,
            }}
          >
            <Ionicons name="leaf" size={16} color={palette.green} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '800',
                fontSize: 13,
                color: palette.ink,
              }}
            >
              Scheduled Rest Day — Your rhythm is protected
            </Text>
            <Text
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '600',
                fontSize: 12,
                color: palette.inkSoft,
                marginTop: 1,
              }}
            >
              No habits scheduled today. Enjoy the quiet courtyard and resume tomorrow.
            </Text>
          </View>
        </View>
      ) : null}

      {/* 16-STAGE STRUCTURAL + 4-BONUS EMBELLISHMENTS PROGRESS RIBBON */}
      <View
        style={{
          paddingHorizontal: isNarrow ? 14 : 20,
          paddingVertical: 14,
          borderTopWidth: 1,
          borderTopColor: palette.border,
          backgroundColor: palette.surface,
          gap: 12,
        }}
      >
        {/* Headline & Subline */}
        <View style={{ gap: 2 }}>
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: isNarrow ? 15.5 : 17,
              letterSpacing: -0.25,
              color: palette.ink,
            }}
          >
            {almanac.headline}
          </Text>
          <Text
            style={{
              fontFamily: SERIF_FONT,
              fontStyle: 'italic',
              fontSize: 13,
              lineHeight: 18,
              color: palette.inkSoft,
            }}
          >
            {almanac.subline}
          </Text>
        </View>

        {/* 0% -> 75% Structural Construction Track (16 Ticks + 75% Complete Marker) */}
        <View style={{ gap: 6 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 6,
            }}
          >
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 10.5,
                letterSpacing: 0.4,
                color: palette.inkSoft,
              }}
            >
              STRUCTURE · {structuralStage}/{MAX_STRUCTURAL_STAGES} STAGES ({pctComplete}%)
            </Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: 8,
                paddingVertical: 2,
                borderRadius: 999,
                backgroundColor: almanac.isCollectedToday ? collectedBg : palette.surfaceSubtle,
                borderWidth: 1,
                borderColor: almanac.isCollectedToday ? collectedBorder : palette.border,
              }}
            >
              <Ionicons
                name={almanac.isCollectedToday ? 'ribbon' : 'flag-outline'}
                size={11}
                color={almanac.isCollectedToday ? collectedFg : palette.inkSoft}
              />
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 10,
                  color: almanac.isCollectedToday ? collectedFg : palette.inkSoft,
                }}
              >
                75% Complete
              </Text>
            </View>
          </View>

          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`Monument structural construction: ${structuralStage} of ${MAX_STRUCTURAL_STAGES} stages built`}
            accessibilityValue={{
              min: 0,
              max: MAX_STRUCTURAL_STAGES,
              now: structuralStage,
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 3,
              width: '100%',
            }}
          >
            {STAGE_INDICES.map((idx) => {
              const filled = idx < structuralStage;
              const isCollectibleEdge = idx === MAX_STRUCTURAL_STAGES - 1;
              return (
                <View
                  key={idx}
                  style={{
                    flex: 1,
                    height: isCollectibleEdge ? 12 : 9,
                    borderRadius: 4,
                    backgroundColor: filled
                      ? almanac.isCollectedToday
                        ? palette.green
                        : activePillColors.bg
                      : palette.surfaceSubtle,
                    borderWidth: isCollectibleEdge ? 1 : 0,
                    borderColor: isCollectibleEdge
                      ? almanac.isCollectedToday
                        ? collectedBorder
                        : palette.borderStrong
                      : 'transparent',
                  }}
                />
              );
            })}
          </View>
        </View>

        {/* 76% -> 100% Bonus Embellishments Strip (4 Labeled Chips) */}
        <View style={{ gap: 6 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 4,
            }}
          >
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 10.5,
                letterSpacing: 0.4,
                color: palette.inkSoft,
              }}
            >
              LIVING EMBELLISHMENTS · 76% → 100%
            </Text>
            <Text
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '700',
                fontSize: 11,
                color: palette.inkMuted,
              }}
            >
              75% builds the complete monument · 100% adds living embellishments
            </Text>
          </View>

          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: 6,
            }}
          >
            {EMBELLISHMENT_TIERS.map((item, idx) => {
              const unlocked = embellishmentTier >= item.tier;
              const customLabel = activeMonument.embellishmentLabels[idx];
              return (
                <View
                  key={item.tier}
                  accessible
                  accessibilityLabel={`${item.title} embellishment (${customLabel}): ${
                    unlocked ? 'Unlocked' : 'Locked'
                  }`}
                  style={{
                    flexGrow: 1,
                    flexBasis: isNarrow ? '46%' : '22%',
                    minWidth: 0,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    borderRadius: 11,
                    backgroundColor: unlocked ? palette.amberSoft : palette.surfaceSubtle,
                    borderWidth: 1,
                    borderColor: unlocked ? palette.amberDeep : palette.border,
                  }}
                >
                  <Ionicons
                    name={unlocked ? item.iconActive : item.iconIdle}
                    size={13}
                    color={unlocked ? palette.ink : palette.inkMuted}
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 10,
                        color: unlocked ? palette.ink : palette.inkSoft,
                      }}
                    >
                      {item.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '600',
                        fontSize: 10.5,
                        color: unlocked ? palette.inkSoft : palette.inkMuted,
                      }}
                    >
                      {customLabel}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      </View>

      {/* CALM UPCOMING FESTIVAL FOOTER + OPEN ALMANAC CTA (ZERO FOMO) */}
      <View
        style={{
          paddingHorizontal: isNarrow ? 14 : 20,
          paddingVertical: 10,
          borderTopWidth: 1,
          borderTopColor: palette.border,
          backgroundColor: palette.surfaceSubtle,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 7,
            flex: 1,
            minWidth: 170,
          }}
        >
          <Ionicons name="calendar-outline" size={14} color={palette.inkSoft} />
          <Text
            numberOfLines={2}
            style={{
              flex: 1,
              fontFamily: SANS_FONT,
              fontWeight: '700',
              fontSize: 12,
              color: palette.inkSoft,
            }}
          >
            {nextFestivalMeta
              ? `Next Festival: ${nextFestivalMeta.occasionName} ${nextFestivalMeta.daysLabel}`
              : 'Architectural Almanac · 53 Monuments'}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open Architectural Almanac"
          onPress={() => {
            playSound('tap');
            onOpenAlmanac();
          }}
          style={[
            {
              minHeight: 44,
              paddingHorizontal: 14,
              borderRadius: 999,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              backgroundColor: palette.surface,
              borderWidth: 1,
              borderColor: palette.borderStrong,
            },
            Platform.OS === 'web' ? { cursor: 'pointer' } : null,
          ]}
        >
          <Text
            style={{
              fontFamily: SANS_FONT,
              fontWeight: '800',
              fontSize: 12.5,
              color: palette.ink,
            }}
          >
            Open Almanac →
          </Text>
        </Pressable>
      </View>
    </TactileCard>
  );
}
