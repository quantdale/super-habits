import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Monument3DCanvas } from '@/reboot/components/monument3d/Monument3DCanvas';
import { CAMERA_PRESETS, type CameraPresetId } from '@/reboot/components/monument3d/cameraPresets';
import {
  MONUMENTS_BY_ID,
  type MonumentId,
  type MonumentMeta,
} from '@/reboot/progression/almanacCatalog';
import {
  MAX_EMBELLISHMENT_TIERS,
  MAX_STRUCTURAL_STAGES,
  type AlmanacCollectionEntry,
  type AlmanacSkyPhase,
} from '@/reboot/progression/almanacEngine';
import {
  getFestivalOccurrencesForYear,
  type FestivalId,
} from '@/reboot/progression/festivalCalendar';
import { toDateKey } from '@/lib/time';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { pressedProps } from '@/reboot/components/pressedProps';
import { dialogA11yProps } from '@/core/ui/dialogA11y';
import { useTextScale } from '@/core/ui/useTextScale';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';

export type MonumentInspectorModalProps = {
  visible: boolean;
  monumentId: MonumentId | null;
  collectionEntry?: AlmanacCollectionEntry | null;
  liveStage?: number;
  liveEmbellishment?: number;
  isDarkTheme?: boolean;
  onClose: () => void;
};

const CAMERA_ORDER: readonly CameraPresetId[] = ['iso', 'front', 'side', 'aerial'];
const MAX_TIMELINE_STEP = MAX_STRUCTURAL_STAGES + MAX_EMBELLISHMENT_TIERS; // 20

const BONUS_TIER_NAMES: readonly [string, string, string, string] = [
  'Landscape',
  'Light',
  'Motion',
  'Radiance',
];

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const STRUCTURAL_STEPS = Array.from({ length: MAX_STRUCTURAL_STAGES + 1 }, (_, i) => i);

/** Formats a YYYY-MM-DD key without timezone drift (e.g. "Feb 17, 2027"). */
function formatDateKeyReadable(dateKey: string | null | undefined): string {
  if (!dateKey) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = SHORT_MONTHS[monthIdx];
  if (!monthName || !Number.isFinite(day) || !Number.isFinite(year)) return dateKey;
  return `${monthName} ${day}, ${year}`;
}

function getNextFestivalDateKey(festivalId: FestivalId, todayKey: string): string | null {
  const yearMatch = /^(\d{4})-/.exec(todayKey);
  const startYear = yearMatch ? Number(yearMatch[1]) : 2026;
  const candidates: string[] = [];
  for (let y = startYear; y <= startYear + 2; y++) {
    const occurrences = getFestivalOccurrencesForYear(y);
    for (const occ of occurrences) {
      if (occ.festivalId === festivalId && occ.endDate >= todayKey) {
        candidates.push(occ.startDate >= todayKey ? occ.startDate : todayKey);
      }
    }
  }
  candidates.sort();
  return candidates[0] ?? null;
}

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

function resolveAccessibleAccentButton(
  accentHex: string,
  fallbackBg: string,
): { bg: string; fg: string } {
  const lum = hexLuminance(accentHex);
  const whiteRatio = contrastRatio(1, lum);
  const darkRatio = contrastRatio(lum, hexLuminance('#16141F'));
  if (whiteRatio >= 4.5) return { bg: accentHex, fg: '#FFFFFF' };
  if (darkRatio >= 4.5) return { bg: accentHex, fg: '#16141F' };
  const fbLum = hexLuminance(fallbackBg);
  return contrastRatio(1, fbLum) >= 4.5
    ? { bg: fallbackBg, fg: '#FFFFFF' }
    : { bg: '#1E253D', fg: '#FFFFFF' };
}

function deriveInitialTimelineStep(
  unlocked: boolean,
  bestEmbellishmentTier: number,
  liveStage: number | undefined,
  liveEmbellishment: number | undefined,
): number {
  if (liveStage !== undefined) {
    const clampedStage = Math.max(0, Math.min(MAX_STRUCTURAL_STAGES, Math.round(liveStage)));
    const clampedBonus =
      clampedStage >= MAX_STRUCTURAL_STAGES
        ? Math.max(0, Math.min(MAX_EMBELLISHMENT_TIERS, Math.round(liveEmbellishment ?? 0)))
        : 0;
    return clampedStage + clampedBonus;
  }
  if (unlocked) {
    const clampedBonus = Math.max(
      0,
      Math.min(MAX_EMBELLISHMENT_TIERS, Math.round(bestEmbellishmentTier)),
    );
    return MAX_STRUCTURAL_STAGES + clampedBonus;
  }
  return 0;
}

function skyPhaseForStep(step: number): AlmanacSkyPhase {
  if (step <= 0) return 'mist';
  if (step <= 5) return 'dawn';
  if (step < MAX_STRUCTURAL_STAGES) return 'sunlit';
  if (step < MAX_TIMELINE_STEP) return 'golden';
  return 'radiant';
}

function buildReturnLine(monument: MonumentMeta): string {
  if (monument.kind === 'calendar') {
    const day = monument.dayOfMonth ?? 1;
    return `Returns on Day ${day}`;
  }
  const todayKey = toDateKey();
  const nextDate = monument.festivalId
    ? getNextFestivalDateKey(monument.festivalId, todayKey)
    : null;
  if (nextDate) {
    return `Returns on ${formatDateKeyReadable(nextDate)}`;
  }
  return `Annual Festival · ${monument.occasionName ?? monument.name}`;
}

function MonumentInspectorContent({
  monument,
  collectionEntry,
  liveStage,
  liveEmbellishment,
  isDarkTheme,
  onClose,
}: {
  monument: MonumentMeta;
  collectionEntry?: AlmanacCollectionEntry | null;
  liveStage?: number;
  liveEmbellishment?: number;
  isDarkTheme?: boolean;
  onClose: () => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound, reduceMotion } = useRebootFX();
  const { width, height: windowHeight } = useWindowDimensions();
  // Labels and control rows keep one line at the ordinary size and wrap once text is enlarged.
  const enlarged = useTextScale() > 1;
  const oneLine = enlarged ? undefined : 1;
  const flexWrap = enlarged ? 'wrap' : 'nowrap';

  const isWide = width >= 720;
  const isNarrow = width < 430;
  const effectiveDark = isDarkTheme ?? palette.isDark;

  const unlocked = Boolean(collectionEntry?.unlocked);
  const canInspectBuild = unlocked || liveStage !== undefined;

  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('iso');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [timelineStep, setTimelineStep] = useState<number>(() =>
    deriveInitialTimelineStep(
      unlocked,
      collectionEntry?.bestEmbellishmentTier ?? 0,
      liveStage,
      liveEmbellishment,
    ),
  );
  const [isReplaying, setIsReplaying] = useState(false);

  // Smooth automated Construction Replay interval (0 -> 16 -> +4)
  useEffect(() => {
    if (!isReplaying || !canInspectBuild) return;
    const stepDelayMs = reduceMotion ? 850 : 600;
    const timer = setInterval(() => {
      setTimelineStep((prev) => {
        if (prev >= MAX_TIMELINE_STEP) {
          setIsReplaying(false);
          return MAX_TIMELINE_STEP;
        }
        return prev + 1;
      });
    }, stepDelayMs);
    return () => clearInterval(timer);
  }, [isReplaying, canInspectBuild, reduceMotion]);

  // Escape-to-close on web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const effectiveStep = canInspectBuild ? timelineStep : 0;
  const displayedStage = Math.min(MAX_STRUCTURAL_STAGES, effectiveStep);
  const displayedBonus = Math.max(0, effectiveStep - MAX_STRUCTURAL_STAGES);
  const activeSkyPhase = skyPhaseForStep(effectiveStep);

  const accentBtn = useMemo(
    () => resolveAccessibleAccentButton(monument.accentHex, palette.blue),
    [monument.accentHex, palette.blue],
  );

  const stageCaption = useMemo(() => {
    if (effectiveStep === 0) {
      return 'Blueprint (0) · Architectural drafting guide';
    }
    if (effectiveStep <= MAX_STRUCTURAL_STAGES) {
      const label = monument.stageLabels[effectiveStep - 1] ?? `Stage ${effectiveStep}`;
      return `Stage ${effectiveStep}/${MAX_STRUCTURAL_STAGES} · ${label}`;
    }
    const bonusIdx = effectiveStep - MAX_STRUCTURAL_STAGES - 1;
    const tierName = BONUS_TIER_NAMES[bonusIdx] ?? 'Flourish';
    const label = monument.embellishmentLabels[bonusIdx] ?? tierName;
    return `Extra ${bonusIdx + 1} of ${MAX_EMBELLISHMENT_TIERS} · ${label}`;
  }, [monument, effectiveStep]);

  const returnLine = useMemo(() => buildReturnLine(monument), [monument]);

  const overlayBg = effectiveDark ? 'rgba(15, 19, 36, 0.88)' : 'rgba(255, 253, 249, 0.92)';
  const overlayBorder = effectiveDark ? 'rgba(245, 240, 230, 0.18)' : 'rgba(28, 26, 36, 0.14)';
  const overlayInk = effectiveDark ? '#F5F0E6' : '#1C1A24';
  const overlayInkSoft = effectiveDark ? '#C9CFE2' : '#4A4658';

  const mostExtras = `${collectionEntry?.bestEmbellishmentTier ?? 0} of ${MAX_EMBELLISHMENT_TIERS}`;

  const sortedYears = collectionEntry ? [...collectionEntry.earnedYears].sort((a, b) => a - b) : [];

  return (
    <Modal
      visible
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      statusBarTranslucent
      onRequestClose={onClose}
      {...dialogA11yProps({ title: `${monument.name} in 3D` })}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(10, 12, 24, 0.72)',
          justifyContent: isWide ? 'center' : 'flex-end',
          alignItems: 'center',
          padding: isWide ? 24 : 0,
        }}
      >
        {/* Tap outside to close. Not a button, so keyboards start at the Close button. */}
        <View
          onStartShouldSetResponder={() => true}
          onResponderRelease={() => {
            playSound('tap');
            onClose();
          }}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
          }}
        />

        {/* Modal Dialog Surface */}
        <View
          accessibilityViewIsModal
          style={{
            width: '100%',
            maxWidth: 780,
            maxHeight: isWide ? Math.min(windowHeight - 48, 860) : windowHeight * 0.94,
            borderRadius: isWide ? 24 : 22,
            borderBottomLeftRadius: isWide ? 24 : 0,
            borderBottomRightRadius: isWide ? 24 : 0,
            backgroundColor: palette.surface,
            borderWidth: 1,
            borderColor: palette.borderStrong,
            overflow: 'hidden',
          }}
        >
          {/* MODAL TOP BAR */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              paddingHorizontal: isNarrow ? 14 : 20,
              paddingVertical: 12,
              borderBottomWidth: 1,
              borderBottomColor: palette.border,
              backgroundColor: palette.surface,
            }}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                numberOfLines={oneLine}
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 10.5,
                  letterSpacing: 0.5,
                  textTransform: 'uppercase',
                  color: palette.inkMuted,
                }}
              >
                {monument.kind === 'festival'
                  ? `Annual Festival · ${monument.occasionName ?? monument.name}`
                  : `Day ${monument.dayOfMonth ?? 1} · Almanac`}
              </Text>
              <Text
                numberOfLines={oneLine}
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: isNarrow ? 18 : 21,
                  letterSpacing: -0.35,
                  color: palette.ink,
                }}
              >
                {monument.name}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close monument inspector"
              onPress={() => {
                playSound('tap');
                setIsReplaying(false);
                onClose();
              }}
              style={[
                {
                  minWidth: 44,
                  minHeight: 44,
                  borderRadius: 999,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: palette.surfaceSubtle,
                  borderWidth: 1,
                  borderColor: palette.borderStrong,
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Ionicons name="close" size={20} color={palette.ink} />
            </Pressable>
          </View>

          {/* SCROLLABLE INSPECTOR BODY */}
          <ScrollView showsVerticalScrollIndicator contentContainerStyle={{ paddingBottom: 24 }}>
            {/* INTERACTIVE 3D VIEWPORT (HEIGHT 340) */}
            <View
              style={{
                position: 'relative',
                width: '100%',
                height: 340,
                overflow: 'hidden',
                backgroundColor: effectiveDark ? '#14192E' : monument.skyHex,
              }}
            >
              <Monument3DCanvas
                monumentId={monument.id}
                structuralStage={displayedStage}
                embellishmentTier={displayedBonus}
                skyPhase={activeSkyPhase}
                isDarkTheme={effectiveDark}
                cameraPreset={cameraPreset}
                presetTrigger={presetTrigger}
                reduceMotion={reduceMotion}
                height={340}
                accessibilityLabel={`Interactive 3D view of ${monument.name}, ${stageCaption}`}
              />

              {/* Bottom Stage Overlay: Orbit cue + 4 Camera Preset Pills */}
              <View
                pointerEvents="box-none"
                style={{
                  position: 'absolute',
                  bottom: 10,
                  left: isNarrow ? 10 : 16,
                  right: isNarrow ? 10 : 16,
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
                  accessibilityLabel="Inspector camera presets"
                  style={{
                    flexDirection: 'row',
                    flexWrap,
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
                        accessibilityLabel={`Camera preset ${label}`}
                        accessibilityState={{ selected: active }}
                        {...pressedProps(active)}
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
                            backgroundColor: active ? accentBtn.bg : 'transparent',
                          },
                          Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                        ]}
                      >
                        <Text
                          style={{
                            fontFamily: MONO_FONT,
                            fontWeight: '800',
                            fontSize: 11,
                            color: active ? accentBtn.fg : overlayInkSoft,
                          }}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Top-left floating status pill on stage */}
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: 12,
                  left: isNarrow ? 10 : 16,
                  paddingHorizontal: 11,
                  paddingVertical: 6,
                  borderRadius: 999,
                  backgroundColor: overlayBg,
                  borderWidth: 1,
                  borderColor: overlayBorder,
                  maxWidth: '88%',
                }}
              >
                <Text
                  numberOfLines={oneLine}
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 11,
                    color: overlayInk,
                  }}
                >
                  {canInspectBuild ? stageCaption : 'Blueprint Preview · Undiscovered'}
                </Text>
              </View>
            </View>

            {/* CONSTRUCTION REPLAY SCRUBBER OR CALM LOCKED BLUEPRINT BANNER */}
            {canInspectBuild ? (
              <View
                style={{
                  paddingHorizontal: isNarrow ? 14 : 20,
                  paddingVertical: 14,
                  borderTopWidth: 1,
                  borderTopColor: palette.border,
                  backgroundColor: palette.surfaceSubtle,
                  gap: 12,
                }}
              >
                {/* Header + Stepper + Replay Build Controls */}
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <View style={{ flex: 1, minWidth: 160 }}>
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 10.5,
                        letterSpacing: 0.45,
                        color: palette.inkMuted,
                      }}
                    >
                      CONSTRUCTION REPLAY
                    </Text>
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '800',
                        fontSize: 13.5,
                        color: palette.ink,
                        marginTop: 2,
                      }}
                    >
                      {stageCaption}
                    </Text>
                  </View>

                  <View
                    style={{
                      maxWidth: '100%',
                      flexDirection: 'row',
                      flexWrap,
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Previous construction stage"
                      disabled={effectiveStep <= 0}
                      onPress={() => {
                        playSound('tick');
                        setIsReplaying(false);
                        setTimelineStep((s) => Math.max(0, s - 1));
                      }}
                      style={[
                        {
                          minWidth: 44,
                          minHeight: 44,
                          borderRadius: 12,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: palette.surface,
                          borderWidth: 1,
                          borderColor: palette.borderStrong,
                          opacity: effectiveStep <= 0 ? 0.45 : 1,
                        },
                        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                      ]}
                    >
                      <Ionicons name="remove" size={18} color={palette.ink} />
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Next construction stage"
                      disabled={effectiveStep >= MAX_TIMELINE_STEP}
                      onPress={() => {
                        playSound('tick');
                        setIsReplaying(false);
                        setTimelineStep((s) => Math.min(MAX_TIMELINE_STEP, s + 1));
                      }}
                      style={[
                        {
                          minWidth: 44,
                          minHeight: 44,
                          borderRadius: 12,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: palette.surface,
                          borderWidth: 1,
                          borderColor: palette.borderStrong,
                          opacity: effectiveStep >= MAX_TIMELINE_STEP ? 0.45 : 1,
                        },
                        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                      ]}
                    >
                      <Ionicons name="add" size={18} color={palette.ink} />
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        isReplaying ? 'Pause build replay' : 'Replay monument build'
                      }
                      onPress={() => {
                        playSound('tap');
                        if (isReplaying) {
                          setIsReplaying(false);
                        } else {
                          if (timelineStep >= MAX_TIMELINE_STEP) {
                            setTimelineStep(0);
                          }
                          setIsReplaying(true);
                        }
                      }}
                      style={[
                        {
                          minHeight: 44,
                          paddingHorizontal: 14,
                          borderRadius: 12,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          backgroundColor: accentBtn.bg,
                        },
                        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                      ]}
                    >
                      <Ionicons
                        name={isReplaying ? 'pause' : 'play'}
                        size={14}
                        color={accentBtn.fg}
                      />
                      <Text
                        style={{
                          fontFamily: SANS_FONT,
                          fontWeight: '800',
                          fontSize: 12.5,
                          color: accentBtn.fg,
                        }}
                      >
                        {isReplaying ? 'Pause' : 'Replay Build'}
                      </Text>
                    </Pressable>
                  </View>
                </View>

                {/* Structural Stage Pills: Blueprint (0) .. Stage 16 */}
                <View style={{ gap: 6 }}>
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 10,
                      letterSpacing: 0.4,
                      color: palette.inkMuted,
                    }}
                  >
                    STRUCTURAL STAGES (BLUEPRINT → 16 COMPLETE)
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 6, paddingVertical: 2 }}
                  >
                    {STRUCTURAL_STEPS.map((stepIdx) => {
                      const selected = effectiveStep === stepIdx;
                      const built = effectiveStep >= stepIdx && stepIdx > 0;
                      const stageName =
                        stepIdx === 0
                          ? 'Blueprint (0)'
                          : `Stage ${stepIdx}: ${monument.stageLabels[stepIdx - 1] ?? ''}`;
                      return (
                        <Pressable
                          key={stepIdx}
                          accessibilityRole="button"
                          accessibilityLabel={stageName}
                          accessibilityState={{ selected }}
                          {...pressedProps(selected)}
                          onPress={() => {
                            playSound('tick');
                            setIsReplaying(false);
                            setTimelineStep(stepIdx);
                          }}
                          style={[
                            {
                              minWidth: 44,
                              minHeight: 44,
                              paddingHorizontal: stepIdx === 0 ? 12 : 10,
                              borderRadius: 11,
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: selected
                                ? accentBtn.bg
                                : built
                                  ? palette.surfaceRaised
                                  : palette.surface,
                              borderWidth: 1.5,
                              borderColor: selected
                                ? accentBtn.bg
                                : built
                                  ? palette.borderStrong
                                  : palette.border,
                            },
                            Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                          ]}
                        >
                          <Text
                            style={{
                              fontFamily: MONO_FONT,
                              fontWeight: '800',
                              fontSize: 11.5,
                              color: selected ? accentBtn.fg : palette.ink,
                            }}
                          >
                            {stepIdx === 0 ? 'Blueprint (0)' : `${stepIdx}`}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>

                {/* Extras: Landscape, Light, Motion, Radiance */}
                <View style={{ gap: 6 }}>
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 10,
                      letterSpacing: 0.4,
                      color: palette.inkMuted,
                    }}
                  >
                    EXTRAS AFTER 75%
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {BONUS_TIER_NAMES.map((tierName, idx) => {
                      const stepValue = MAX_STRUCTURAL_STAGES + idx + 1;
                      const selected = effectiveStep === stepValue;
                      const reached = effectiveStep >= stepValue;
                      const customLabel = monument.embellishmentLabels[idx];
                      return (
                        <Pressable
                          key={tierName}
                          accessibilityRole="button"
                          accessibilityLabel={`${tierName}: ${customLabel}`}
                          accessibilityState={{ selected }}
                          {...pressedProps(selected)}
                          onPress={() => {
                            playSound('tick');
                            setIsReplaying(false);
                            setTimelineStep(stepValue);
                          }}
                          style={[
                            {
                              minHeight: 44,
                              flexGrow: 1,
                              flexBasis: isNarrow ? '46%' : '22%',
                              paddingHorizontal: 10,
                              paddingVertical: 7,
                              borderRadius: 11,
                              justifyContent: 'center',
                              backgroundColor: selected
                                ? accentBtn.bg
                                : reached
                                  ? palette.amberSoft
                                  : palette.surface,
                              borderWidth: 1.5,
                              borderColor: selected
                                ? accentBtn.bg
                                : reached
                                  ? palette.amberDeep
                                  : palette.border,
                            },
                            Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                          ]}
                        >
                          <Text
                            numberOfLines={oneLine}
                            style={{
                              fontFamily: MONO_FONT,
                              fontWeight: '800',
                              fontSize: 10.5,
                              color: selected ? accentBtn.fg : palette.ink,
                            }}
                          >
                            {tierName}
                          </Text>
                          <Text
                            numberOfLines={oneLine}
                            style={{
                              fontFamily: SANS_FONT,
                              fontWeight: '600',
                              fontSize: 10.5,
                              color: selected ? accentBtn.fg : palette.inkSoft,
                            }}
                          >
                            {customLabel}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>
            ) : (
              /* CALM LOCKED BLUEPRINT DISCOVERY CARD (ZERO FOMO) */
              <View
                style={{
                  paddingHorizontal: isNarrow ? 14 : 20,
                  paddingVertical: 14,
                  borderTopWidth: 1,
                  borderTopColor: palette.border,
                  backgroundColor: palette.surfaceWarm,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: palette.surface,
                    borderWidth: 1,
                    borderColor: palette.borderStrong,
                  }}
                >
                  <Ionicons name="compass-outline" size={20} color={palette.ink} />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text
                    style={{
                      fontFamily: DISPLAY_FONT,
                      fontWeight: '800',
                      fontSize: 14.5,
                      color: palette.ink,
                    }}
                  >
                    {returnLine}
                  </Text>
                  <Text
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: '600',
                      fontSize: 12.5,
                      lineHeight: 17,
                      color: palette.inkSoft,
                    }}
                  >
                    Reach 75% of your scheduled habits on that day to raise this monument in full 3D
                    and add it to your Almanac.
                  </Text>
                </View>
              </View>
            )}

            {/* ALMANAC PLAQUE */}
            <View
              style={{
                paddingHorizontal: isNarrow ? 14 : 20,
                paddingTop: 16,
                gap: 14,
              }}
            >
              <View
                style={{
                  padding: 16,
                  borderRadius: 16,
                  backgroundColor: palette.surfaceSubtle,
                  borderWidth: 1,
                  borderColor: palette.border,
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
                      textTransform: 'uppercase',
                      color: palette.inkMuted,
                    }}
                  >
                    ALMANAC PLAQUE
                  </Text>
                  <View
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 3,
                      borderRadius: 999,
                      backgroundColor: palette.surface,
                      borderWidth: 1,
                      borderColor: palette.borderStrong,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '800',
                        fontSize: 11,
                        color: palette.inkSoft,
                      }}
                    >
                      {monument.regionTag}
                    </Text>
                  </View>
                </View>

                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 18,
                    color: palette.ink,
                  }}
                >
                  {monument.name}
                </Text>

                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '700',
                    fontSize: 13,
                    color: palette.inkSoft,
                  }}
                >
                  {monument.heritage}
                </Text>

                <Text
                  style={{
                    fontFamily: SERIF_FONT,
                    fontStyle: 'italic',
                    fontSize: 13.5,
                    lineHeight: 20,
                    color: palette.ink,
                  }}
                >
                  {monument.tagline}
                </Text>

                {monument.culturalNote ? (
                  <View
                    style={{
                      marginTop: 4,
                      paddingTop: 10,
                      borderTopWidth: 1,
                      borderTopColor: palette.border,
                      gap: 4,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 10,
                        letterSpacing: 0.45,
                        color: palette.inkMuted,
                      }}
                    >
                      CULTURAL NOTE
                    </Text>
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '600',
                        fontSize: 12.5,
                        lineHeight: 19,
                        color: palette.inkSoft,
                      }}
                    >
                      {monument.culturalNote}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* PERSONAL HISTORY CARD (WHEN UNLOCKED) */}
              {unlocked && collectionEntry ? (
                <View
                  style={{
                    padding: 16,
                    borderRadius: 16,
                    backgroundColor: palette.surface,
                    borderWidth: 1,
                    borderColor: palette.borderStrong,
                    gap: 12,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 10.5,
                      letterSpacing: 0.5,
                      textTransform: 'uppercase',
                      color: palette.inkMuted,
                    }}
                  >
                    PERSONAL BUILDING RECORD
                  </Text>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                    {[
                      {
                        label: 'First Earned',
                        value: formatDateKeyReadable(collectionEntry.firstEarnedDate),
                      },
                      {
                        label: 'Last Earned',
                        value: formatDateKeyReadable(collectionEntry.lastEarnedDate),
                      },
                      {
                        label: 'Times Built',
                        value: `${collectionEntry.timesEarned}`,
                      },
                      {
                        label: 'Most Extras',
                        value: mostExtras,
                      },
                    ].map((stat) => (
                      <View
                        key={stat.label}
                        style={{
                          flexGrow: 1,
                          flexBasis: isNarrow ? '44%' : '22%',
                          minWidth: 120,
                          padding: 10,
                          borderRadius: 12,
                          backgroundColor: palette.surfaceSubtle,
                          borderWidth: 1,
                          borderColor: palette.border,
                          gap: 3,
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: MONO_FONT,
                            fontWeight: '700',
                            fontSize: 10,
                            textTransform: 'uppercase',
                            color: palette.inkMuted,
                          }}
                        >
                          {stat.label}
                        </Text>
                        <Text
                          style={{
                            fontFamily: SANS_FONT,
                            fontWeight: '800',
                            fontSize: 13,
                            color: palette.ink,
                          }}
                        >
                          {stat.value}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {/* Multi-Year Festival Commemorations Year Seals */}
                  {monument.kind === 'festival' && sortedYears.length > 0 ? (
                    <View
                      style={{
                        paddingTop: 10,
                        borderTopWidth: 1,
                        borderTopColor: palette.border,
                        gap: 8,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: MONO_FONT,
                          fontWeight: '800',
                          fontSize: 10,
                          letterSpacing: 0.45,
                          textTransform: 'uppercase',
                          color: palette.inkMuted,
                        }}
                      >
                        FESTIVAL COMMEMORATIONS
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {sortedYears.map((yr) => (
                          <View
                            key={yr}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 5,
                              paddingHorizontal: 11,
                              paddingVertical: 6,
                              borderRadius: 999,
                              backgroundColor: '#145E3B',
                              borderWidth: 1,
                              borderColor: '#E2B249',
                            }}
                          >
                            <Ionicons name="ribbon" size={12} color="#FFF5D6" />
                            <Text
                              style={{
                                fontFamily: MONO_FONT,
                                fontWeight: '800',
                                fontSize: 11.5,
                                color: '#FFF5D6',
                              }}
                            >
                              {yr}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function MonumentInspectorModal({
  visible,
  monumentId,
  collectionEntry,
  liveStage,
  liveEmbellishment,
  isDarkTheme,
  onClose,
}: MonumentInspectorModalProps) {
  if (!visible || !monumentId) {
    return null;
  }
  const monument = MONUMENTS_BY_ID[monumentId];
  if (!monument) {
    return null;
  }
  return (
    <MonumentInspectorContent
      key={monument.id}
      monument={monument}
      collectionEntry={collectionEntry}
      liveStage={liveStage}
      liveEmbellishment={liveEmbellishment}
      isDarkTheme={isDarkTheme}
      onClose={onClose}
    />
  );
}
