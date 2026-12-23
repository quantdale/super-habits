import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, {
  Defs,
  LinearGradient as SvgGradient,
  Path,
  Polygon,
  Rect,
  Stop,
} from 'react-native-svg';
import {
  DISPLAY_FONT,
  MONO_FONT,
  SANS_FONT,
  SERIF_FONT,
  STUDIO_TYPE,
  useWorldTheme,
  type WorldThemeId,
} from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import { pressedProps } from '@/reboot/components/pressedProps';
import {
  CULTIVAR_META,
  PLANT_SPECIES_BY_ID,
  PLANT_SPECIES_LIST,
  type CultivarTier,
  type PlantSpeciesId,
  type PlantWing,
} from '@/reboot/progression/botanicalCatalog';
import {
  TASKS_PER_PLANT,
  TOTAL_SPECIES_COUNT,
  type ConservatorySkyPhase,
  type TaskConservatoryState,
} from '@/reboot/progression/taskConservatory';
import { LowPolyPlantSpecimen } from '@/reboot/components/botanical/LowPolyPlantSpecimen';

export type LivingTaskConservatoryProps = {
  conservatory: TaskConservatoryState;
  growthPulseKey?: number;
  /** Rejects when the choice was not saved. */
  onSelectNextSeed?: (speciesId: PlantSpeciesId | null) => Promise<void>;
  onOpenPassport?: () => void;
};

type SkyThemeVisuals = {
  top: string;
  bottom: string;
  archFill: string;
  archStroke: string;
  beamPrimary: string;
  beamSecondary: string;
  beamOpacity: number;
  benchFill: string;
  benchRim: string;
  pedestalBg: string;
  pedestalBorder: string;
};

const WING_LABELS: Record<PlantWing, string> = {
  tree: 'Tree Wing',
  flower: 'Flower Wing',
  tropical: 'Tropical Wing',
  sculptural: 'Sculptural Wing',
};

const WING_FILTER_TABS: readonly { id: 'all' | PlantWing; label: string }[] = [
  { id: 'all', label: 'All (24)' },
  { id: 'tree', label: 'Trees' },
  { id: 'flower', label: 'Flowers' },
  { id: 'tropical', label: 'Tropical' },
  { id: 'sculptural', label: 'Sculptural' },
];

const GROWTH_ACT_GROUPS = [
  { actIndex: 0, startStep: 1, endStep: 5 },
  { actIndex: 1, startStep: 6, endStep: 10 },
  { actIndex: 2, startStep: 11, endStep: 15 },
  { actIndex: 3, startStep: 16, endStep: 20 },
] as const;

const SKY_PHASE_LIGHT: Record<
  Exclude<WorldThemeId, 'obsidian'>,
  Record<ConservatorySkyPhase, { top: string; bottom: string; beamOpacity: number }>
> = {
  atelier: {
    mist: { top: '#F1EFE7', bottom: '#E7EDE4', beamOpacity: 0.08 },
    dawn: { top: '#F6EFE1', bottom: '#EAF1E6', beamOpacity: 0.14 },
    sunlit: { top: '#FAF2DF', bottom: '#E7F2E7', beamOpacity: 0.22 },
    golden: { top: '#FCF0D4', bottom: '#E8F2E2', beamOpacity: 0.29 },
    radiant: { top: '#FDF1CC', bottom: '#E2F3E4', beamOpacity: 0.36 },
  },
  terrarium: {
    mist: { top: '#EAF2EB', bottom: '#E0ECE2', beamOpacity: 0.08 },
    dawn: { top: '#EEF3E7', bottom: '#E2EFE4', beamOpacity: 0.14 },
    sunlit: { top: '#F3F5E2', bottom: '#E0F0E3', beamOpacity: 0.21 },
    golden: { top: '#F6F2DA', bottom: '#E0F0E0', beamOpacity: 0.28 },
    radiant: { top: '#F8F3D1', bottom: '#DBF1E0', beamOpacity: 0.35 },
  },
  sunset: {
    mist: { top: '#F8EFE6', bottom: '#F1E6DB', beamOpacity: 0.08 },
    dawn: { top: '#FBECE0', bottom: '#F2E7DC', beamOpacity: 0.15 },
    sunlit: { top: '#FDECD8', bottom: '#F1E9DD', beamOpacity: 0.22 },
    golden: { top: '#FEE9CC', bottom: '#F1EBD9', beamOpacity: 0.29 },
    radiant: { top: '#FEEBC4', bottom: '#ECF0DA', beamOpacity: 0.36 },
  },
};

const SKY_PHASE_DARK: Record<
  ConservatorySkyPhase,
  { top: string; bottom: string; beamOpacity: number }
> = {
  mist: { top: '#141B2B', bottom: '#1A2436', beamOpacity: 0.07 },
  dawn: { top: '#162030', bottom: '#1C2B39', beamOpacity: 0.13 },
  sunlit: { top: '#182532', bottom: '#1F3338', beamOpacity: 0.2 },
  golden: { top: '#1E2832', bottom: '#253937', beamOpacity: 0.27 },
  radiant: { top: '#232D34', bottom: '#28413A', beamOpacity: 0.34 },
};

function resolveSkyVisuals(themeId: WorldThemeId, skyPhase: ConservatorySkyPhase): SkyThemeVisuals {
  if (themeId === 'obsidian') {
    const dark = SKY_PHASE_DARK[skyPhase];
    return {
      top: dark.top,
      bottom: dark.bottom,
      archFill: 'rgba(255, 255, 255, 0.04)',
      archStroke: 'rgba(218, 232, 255, 0.12)',
      beamPrimary: '#F5C45E',
      beamSecondary: '#66D49B',
      beamOpacity: dark.beamOpacity,
      benchFill: '#151B2E',
      benchRim: 'rgba(245, 240, 230, 0.10)',
      pedestalBg: 'rgba(12, 16, 29, 0.42)',
      pedestalBorder: 'rgba(243, 233, 210, 0.14)',
    };
  }

  const light = SKY_PHASE_LIGHT[themeId][skyPhase];
  const benchFill =
    themeId === 'terrarium' ? '#DCE9DC' : themeId === 'sunset' ? '#EFE0CF' : '#ECE3D3';
  const benchRim =
    themeId === 'terrarium' ? '#F5FAF5' : themeId === 'sunset' ? '#FDF7F0' : '#FAF5EB';

  return {
    top: light.top,
    bottom: light.bottom,
    archFill: 'rgba(255, 255, 255, 0.44)',
    archStroke: 'rgba(28, 38, 32, 0.09)',
    beamPrimary: '#FFE79E',
    beamSecondary: '#FFF4C8',
    beamOpacity: light.beamOpacity,
    benchFill,
    benchRim,
    pedestalBg: 'rgba(255, 255, 255, 0.56)',
    pedestalBorder: 'rgba(27, 25, 36, 0.10)',
  };
}

function resolveCultivarBadgeColors(
  tier: CultivarTier,
  isDark: boolean,
): { bg: string; border: string; fg: string } {
  if (tier === 'golden') {
    return isDark
      ? { bg: 'rgba(245, 181, 68, 0.18)', border: 'rgba(245, 181, 68, 0.48)', fg: '#FCD97B' }
      : { bg: '#FBF0D1', border: '#D49E2A', fg: '#6E4504' };
  }
  if (tier === 'moonlit') {
    return isDark
      ? { bg: 'rgba(126, 156, 216, 0.22)', border: 'rgba(155, 194, 247, 0.48)', fg: '#D4E6FF' }
      : { bg: '#E6F0FC', border: '#7596D4', fg: '#21437D' };
  }
  if (tier === 'royal') {
    return isDark
      ? { bg: 'rgba(156, 92, 230, 0.22)', border: 'rgba(196, 155, 255, 0.48)', fg: '#E4C8FF' }
      : { bg: '#F1EAFC', border: '#9558DF', fg: '#51238E' };
  }
  return isDark
    ? { bg: 'rgba(255, 255, 255, 0.09)', border: 'rgba(255, 255, 255, 0.18)', fg: '#E6E9F5' }
    : { bg: 'rgba(28, 26, 36, 0.07)', border: 'rgba(28, 26, 36, 0.15)', fg: '#3A3648' };
}

function resolveProgressFill(
  cultivarTier: CultivarTier,
  isDark: boolean,
  defaultGreen: string,
): { fill: string; edge: string } {
  if (cultivarTier === 'golden') {
    return isDark ? { fill: '#F0B63A', edge: '#C78916' } : { fill: '#C98A16', edge: '#996408' };
  }
  if (cultivarTier === 'moonlit') {
    return isDark ? { fill: '#6FA3F2', edge: '#4674BE' } : { fill: '#3566C4', edge: '#244A94' };
  }
  if (cultivarTier === 'royal') {
    return isDark ? { fill: '#A879F5', edge: '#7A4BC7' } : { fill: '#6D48C7', edge: '#4E309C' };
  }
  return isDark ? { fill: defaultGreen, edge: '#1E945A' } : { fill: defaultGreen, edge: '#145C38' };
}

/**
 * Tasks-powered Living Botanical Conservatory hero card for `QuestBoardScreen`.
 *
 * Every completed task advances the active potted specimen by 1 visible botanical
 * growth step (0..20) and persists across days. Reaching stage 20 preserves the
 * mature specimen in the permanent collection and begins the next conservatory vessel.
 */
export function LivingTaskConservatory({
  conservatory,
  growthPulseKey = 0,
  onSelectNextSeed,
  onOpenPassport,
}: LivingTaskConservatoryProps) {
  const { palette, themeId } = useWorldTheme();
  const fx = useRebootFX();
  const { width } = useWindowDimensions();
  const uid = useId().replace(/:/g, '');

  const isWide = width >= 760;
  const isCompact = width < 520;

  const [seedDrawerOpen, setSeedDrawerOpen] = useState(false);
  const [wingFilter, setWingFilter] = useState<'all' | PlantWing>('all');

  const [saveError, setSaveError] = useState<{ reason: string; attempt: number }>();
  const openRef = useRef(true);
  useEffect(() => {
    openRef.current = true;
    return () => {
      openRef.current = false;
    };
  }, []);

  const selectSeed = async (speciesId: PlantSpeciesId | null) => {
    try {
      await onSelectNextSeed?.(speciesId);
      setSaveError(undefined);
    } catch (err) {
      const reason = getSaveFailureMessage(err, 'Failed to update your next conservatory seed.');
      // The dialog covers the toast, which is in view only once the dialog has closed.
      if (!openRef.current) fx.showError('Could not save seed choice', reason);
      setSaveError((prev) => ({ reason, attempt: (prev?.attempt ?? 0) + 1 }));
    }
  };

  const { activePlant, justMaturedSpecimen } = conservatory;
  const sky = resolveSkyVisuals(themeId, conservatory.skyPhase);
  const cultivarColors = resolveCultivarBadgeColors(activePlant.cultivarTier, palette.isDark);
  const progressColors = resolveProgressFill(
    activePlant.cultivarTier,
    palette.isDark,
    palette.green,
  );

  const recentMatureSpecimens = useMemo(
    () => conservatory.matureSpecimens.slice(-5).reverse(),
    [conservatory.matureSpecimens],
  );

  const filteredSeedSpecies = useMemo(
    () =>
      wingFilter === 'all'
        ? PLANT_SPECIES_LIST
        : PLANT_SPECIES_LIST.filter((species) => species.wing === wingFilter),
    [wingFilter],
  );

  const discoveryBadgeColors = palette.isDark
    ? { bg: 'rgba(56, 196, 126, 0.20)', border: 'rgba(56, 196, 126, 0.48)', fg: '#7AE8AE' }
    : { bg: palette.greenSoft, border: `${palette.green}55`, fg: '#135735' };

  const justMaturedSpecies = justMaturedSpecimen
    ? PLANT_SPECIES_BY_ID[justMaturedSpecimen.speciesId]
    : null;

  const remainingCopy =
    activePlant.tasksRemaining === 1
      ? '1 task until full bloom · Growth persists across days'
      : `${activePlant.tasksRemaining} tasks until full bloom · Growth persists across days`;

  const webPointerStyle: ViewStyle | null =
    Platform.OS === 'web' ? { cursor: 'pointer', userSelect: 'none' } : null;

  const specimenSize = isWide ? 168 : 144;

  return (
    <View>
      {/* ARCHED GLASSHOUSE BOTANICAL CONSERVATORY STAGE */}
      <View
        style={{
          position: 'relative',
          overflow: 'hidden',
          paddingHorizontal: isCompact ? 16 : 24,
          paddingTop: isCompact ? 18 : 24,
          paddingBottom: isCompact ? 18 : 22,
          backgroundColor: sky.bottom,
        }}
      >
        {/* Crisp Victorian Glasshouse Botanical Backdrop */}
        <View
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
          pointerEvents="none"
        >
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 800 320"
            preserveAspectRatio="xMidYMid slice"
          >
            <Defs>
              <SvgGradient id={`taskConsSky-${uid}`} x1="0" y1="0" x2="0.25" y2="1">
                <Stop offset="0%" stopColor={sky.top} />
                <Stop offset="100%" stopColor={sky.bottom} />
              </SvgGradient>
            </Defs>

            <Rect x="0" y="0" width="800" height="320" fill={`url(#taskConsSky-${uid})`} />

            {/* Arched Conservatory Glass Bays */}
            <Path
              d="M 48 320 L 48 134 A 136 106 0 0 1 320 134 L 320 320 Z"
              fill={sky.archFill}
              stroke={sky.archStroke}
              strokeWidth={1.5}
            />
            <Path
              d="M 352 320 L 352 122 A 142 108 0 0 1 636 122 L 636 320 Z"
              fill={sky.archFill}
              opacity={0.78}
              stroke={sky.archStroke}
              strokeWidth={1.5}
            />
            <Path
              d="M 664 320 L 664 152 A 96 80 0 0 1 856 152 L 856 320 Z"
              fill={sky.archFill}
              opacity={0.52}
              stroke={sky.archStroke}
              strokeWidth={1.5}
            />

            {/* Delicate Glasshouse Mullions */}
            <Path
              d="M 184 28 L 184 260 M 494 14 L 494 260 M 48 158 L 320 158 M 352 152 L 636 152"
              stroke={sky.archStroke}
              strokeWidth={1}
            />

            {/* Sunlit Slanted Conservatory Beams */}
            <Polygon
              points="130,0 285,0 165,320 15,320"
              fill={sky.beamPrimary}
              opacity={sky.beamOpacity}
            />
            <Polygon
              points="395,0 530,0 410,320 285,320"
              fill={sky.beamSecondary}
              opacity={sky.beamOpacity * 0.78}
            />

            {/* Grounded Stoneware Conservatory Bench */}
            <Polygon points="0,256 800,256 800,320 0,320" fill={sky.benchFill} />
            <Polygon points="0,256 800,256 800,263 0,263" fill={sky.benchRim} />
          </Svg>
        </View>

        {/* Hero Foreground: Specimen Pedestal + Editorial Metadata */}
        <View
          style={{
            flexDirection: isWide ? 'row' : 'column',
            alignItems: 'center',
            gap: isWide ? 24 : 14,
          }}
        >
          {/* Specimen Alcove Pedestal */}
          <View
            style={{
              width: isWide ? 204 : 172,
              height: isWide ? 196 : 168,
              borderRadius: 28,
              backgroundColor: sky.pedestalBg,
              borderWidth: 1,
              borderColor: sky.pedestalBorder,
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <LowPolyPlantSpecimen
              species={activePlant.species}
              growthStep={activePlant.growthStep}
              cultivarTier={activePlant.cultivarTier}
              size={specimenSize}
              animateKey={growthPulseKey}
              reduceMotion={fx.reduceMotion}
              accessibilityLabel={`${activePlant.species.name}, Plant number ${activePlant.plantNumber}, Stage ${activePlant.growthStep} of ${TASKS_PER_PLANT}, ${activePlant.stageTitle}`}
            />
          </View>

          {/* Editorial Botanical Metadata Column */}
          <View
            style={{
              flex: isWide ? 1 : undefined,
              width: isWide ? undefined : '100%',
              minWidth: 0,
              gap: 10,
            }}
          >
            {/* Top Metadata Pills */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
              <View
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: 999,
                  backgroundColor: palette.isDark
                    ? 'rgba(255, 255, 255, 0.10)'
                    : 'rgba(28, 26, 36, 0.08)',
                  borderWidth: 1,
                  borderColor: palette.border,
                }}
              >
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 11,
                    color: palette.ink,
                    letterSpacing: 0.3,
                  }}
                >
                  Plant #{activePlant.plantNumber}
                </Text>
              </View>

              {activePlant.cycle >= 2 ? (
                <View
                  style={{
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: 999,
                    backgroundColor: cultivarColors.bg,
                    borderWidth: 1,
                    borderColor: cultivarColors.border,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: '800',
                      fontSize: 11,
                      color: cultivarColors.fg,
                    }}
                  >
                    {CULTIVAR_META[activePlant.cultivarTier].badgeLabel} Cultivar
                  </Text>
                </View>
              ) : null}

              <View
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: 999,
                  backgroundColor: palette.isDark
                    ? 'rgba(255, 255, 255, 0.07)'
                    : 'rgba(255, 255, 255, 0.72)',
                  borderWidth: 1,
                  borderColor: palette.border,
                }}
              >
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '700',
                    fontSize: 11,
                    color: palette.inkSoft,
                  }}
                >
                  {WING_LABELS[activePlant.species.wing]}
                </Text>
              </View>

              {activePlant.isBrandNewDiscovery ? (
                <View
                  style={{
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: 999,
                    backgroundColor: discoveryBadgeColors.bg,
                    borderWidth: 1,
                    borderColor: discoveryBadgeColors.border,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 10.5,
                      color: discoveryBadgeColors.fg,
                      letterSpacing: 0.5,
                    }}
                  >
                    NEW DISCOVERY
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Species Name, Latin Subtitle, and Stage Readout */}
            <View style={{ gap: 2 }}>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: isCompact ? 22 : 26,
                  lineHeight: isCompact ? 27 : 31,
                  color: palette.ink,
                  letterSpacing: -0.5,
                }}
              >
                {activePlant.species.name}
              </Text>

              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'baseline',
                  columnGap: 8,
                  rowGap: 2,
                }}
              >
                <Text
                  style={{
                    fontFamily: SERIF_FONT,
                    fontStyle: 'italic',
                    fontSize: 13.5,
                    color: palette.inkSoft,
                  }}
                >
                  {activePlant.species.latinName}
                </Text>
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '700',
                    fontSize: 12.5,
                    color: palette.inkSoft,
                  }}
                >
                  · {activePlant.stageTitle}
                </Text>
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 12,
                    color: palette.ink,
                  }}
                >
                  Stage {activePlant.growthStep}/{TASKS_PER_PLANT}
                </Text>
              </View>
            </View>

            {/* 20-Segment Tactile Growth Bar (4 acts of 5 segments) */}
            <View style={{ gap: 6 }}>
              <View
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel={`Botanical growth progress: Stage ${activePlant.growthStep} of ${TASKS_PER_PLANT}, ${activePlant.stageTitle}`}
                accessibilityValue={{
                  min: 0,
                  max: TASKS_PER_PLANT,
                  now: activePlant.growthStep,
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: isCompact ? 6 : 8,
                  width: '100%',
                }}
              >
                {GROWTH_ACT_GROUPS.map((group) => (
                  <View
                    key={group.actIndex}
                    style={{
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: isCompact ? 2 : 3,
                    }}
                  >
                    {Array.from({ length: 5 }, (_, offset) => {
                      const stepNumber = group.startStep + offset;
                      const isFilled = activePlant.growthStep >= stepNumber;
                      const isCurrentTip = activePlant.growthStep === stepNumber;
                      return (
                        <View
                          key={stepNumber}
                          style={{
                            flex: 1,
                            height: isCurrentTip ? 9 : 8,
                            borderRadius: 4,
                            backgroundColor: isFilled
                              ? progressColors.fill
                              : palette.isDark
                                ? 'rgba(255, 255, 255, 0.13)'
                                : 'rgba(28, 26, 36, 0.12)',
                            borderBottomWidth: isFilled ? 1.5 : 0,
                            borderBottomColor: progressColors.edge,
                          }}
                        />
                      );
                    })}
                  </View>
                ))}
              </View>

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
                    fontFamily: SANS_FONT,
                    fontWeight: '700',
                    fontSize: 11.5,
                    color: palette.inkSoft,
                  }}
                >
                  {activePlant.actLabel}
                </Text>
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '700',
                    fontSize: 11.5,
                    color: palette.inkSoft,
                  }}
                >
                  {conservatory.completedTodayCount > 0
                    ? `${conservatory.completedTodayCount} done today`
                    : null}
                </Text>
              </View>
            </View>

            {/* Celebratory banner OR Calm Encouraging Microcopy */}
            {justMaturedSpecimen && justMaturedSpecies ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderRadius: 16,
                  backgroundColor: discoveryBadgeColors.bg,
                  borderWidth: 1,
                  borderColor: discoveryBadgeColors.border,
                }}
              >
                <LowPolyPlantSpecimen
                  species={justMaturedSpecies}
                  growthStep={TASKS_PER_PLANT}
                  cultivarTier={justMaturedSpecimen.cultivarTier}
                  size={44}
                  instant
                  reduceMotion={fx.reduceMotion}
                />
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text
                    style={{
                      fontFamily: DISPLAY_FONT,
                      fontWeight: '800',
                      fontSize: 13,
                      color: discoveryBadgeColors.fg,
                    }}
                  >
                    {justMaturedSpecies.name} joined your Conservatory!
                  </Text>
                  <Text
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: '600',
                      fontSize: 12,
                      color: palette.inkSoft,
                    }}
                  >
                    Plant #{activePlant.plantNumber} is potted and ready · Growth persists across
                    days
                  </Text>
                </View>
              </View>
            ) : (
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '600',
                  fontSize: 12.5,
                  lineHeight: 18,
                  color: palette.inkSoft,
                }}
              >
                {remainingCopy}
              </Text>
            )}
          </View>
        </View>
      </View>

      {/* MASTER BOTANIST COLLAPSIBLE "CHOOSE NEXT SEED" DRAWER (CYCLE 2+ AT STAGE 0) */}
      {conservatory.canChooseNextSeed ? (
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: palette.border,
            backgroundColor: palette.surfaceWarm,
            paddingHorizontal: isCompact ? 16 : 24,
            paddingVertical: 12,
            gap: 12,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              seedDrawerOpen ? 'Collapse Choose Next Seed drawer' : 'Expand Choose Next Seed drawer'
            }
            aria-expanded={seedDrawerOpen}
            onPress={() => {
              fx.playSound('tap');
              setSeedDrawerOpen((open) => !open);
            }}
            style={[
              {
                minHeight: 44,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                paddingVertical: 6,
              },
              webPointerStyle,
            ]}
          >
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 12,
                  backgroundColor: cultivarColors.bg,
                  borderWidth: 1,
                  borderColor: cultivarColors.border,
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Ionicons name="leaf" size={16} color={cultivarColors.fg} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 14,
                    color: palette.ink,
                  }}
                >
                  Choose Next Seed
                </Text>
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '600',
                    fontSize: 12,
                    color: palette.inkSoft,
                  }}
                >
                  Master Botanist · Pick any of {TOTAL_SPECIES_COUNT} species or Conservatory
                  Surprise
                </Text>
              </View>
            </View>
            <Ionicons
              name={seedDrawerOpen ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={palette.inkSoft}
            />
          </Pressable>

          {saveError ? (
            <Text
              // Remounted, so the same failure is announced again after another try.
              key={saveError.attempt}
              accessibilityRole="alert"
              accessibilityLiveRegion="assertive"
              style={{ ...STUDIO_TYPE.label, color: palette.coral }}
            >
              Could not save seed choice. {saveError.reason}
            </Text>
          ) : null}

          {seedDrawerOpen ? (
            <View style={{ gap: 10, paddingBottom: 4 }}>
              {/* Wing Filter Row + Conservatory Surprise */}
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {WING_FILTER_TABS.map((tab) => {
                    const isActive = wingFilter === tab.id;
                    return (
                      <Pressable
                        key={tab.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Filter seeds by ${tab.label}`}
                        accessibilityState={{ selected: isActive }}
                        {...pressedProps(isActive)}
                        onPress={() => {
                          fx.playSound('tap');
                          setWingFilter(tab.id);
                        }}
                        style={[
                          {
                            minHeight: 44,
                            minWidth: 44,
                            paddingHorizontal: 12,
                            justifyContent: 'center',
                            alignItems: 'center',
                            borderRadius: 999,
                            backgroundColor: isActive ? palette.ink : palette.surface,
                            borderWidth: 1,
                            borderColor: isActive ? palette.ink : palette.borderStrong,
                          },
                          webPointerStyle,
                        ]}
                      >
                        <Text
                          style={{
                            fontFamily: SANS_FONT,
                            fontWeight: '700',
                            fontSize: 12,
                            color: isActive ? palette.inkInverse : palette.ink,
                          }}
                        >
                          {tab.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Select Conservatory Surprise automatic species rotation"
                  onPress={() => {
                    fx.playSound('pop');
                    void selectSeed(null);
                    setSeedDrawerOpen(false);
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
                      backgroundColor: cultivarColors.bg,
                      borderWidth: 1,
                      borderColor: cultivarColors.border,
                    },
                    webPointerStyle,
                  ]}
                >
                  <Ionicons name="sparkles" size={14} color={cultivarColors.fg} />
                  <Text
                    style={{
                      fontFamily: DISPLAY_FONT,
                      fontWeight: '800',
                      fontSize: 12.5,
                      color: cultivarColors.fg,
                    }}
                  >
                    Conservatory Surprise
                  </Text>
                </Pressable>
              </View>

              {/* 24-Species Seed Picker Grid */}
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                {filteredSeedSpecies.map((species) => {
                  const isSelected = species.id === activePlant.speciesId;
                  return (
                    <Pressable
                      key={species.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Plant ${species.name}, ${WING_LABELS[species.wing]}`}
                      accessibilityState={{ selected: isSelected }}
                      {...pressedProps(isSelected)}
                      onPress={() => {
                        fx.playSound('pop');
                        void selectSeed(species.id);
                        setSeedDrawerOpen(false);
                      }}
                      style={[
                        {
                          width: isCompact ? '31%' : 104,
                          minWidth: 92,
                          minHeight: 92,
                          flexGrow: isCompact ? 1 : 0,
                          paddingVertical: 8,
                          paddingHorizontal: 6,
                          borderRadius: 16,
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 4,
                          backgroundColor: isSelected ? palette.surfaceRaised : palette.surface,
                          borderWidth: isSelected ? 2 : 1,
                          borderColor: isSelected ? progressColors.fill : palette.border,
                        },
                        webPointerStyle,
                      ]}
                    >
                      <LowPolyPlantSpecimen
                        species={species}
                        growthStep={TASKS_PER_PLANT}
                        cultivarTier={activePlant.cultivarTier}
                        size={48}
                        instant
                        reduceMotion={fx.reduceMotion}
                      />
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: SANS_FONT,
                          fontWeight: isSelected ? '800' : '700',
                          fontSize: 11,
                          color: palette.ink,
                          textAlign: 'center',
                        }}
                      >
                        {species.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* COMPACT RECENT PLANTS SHELF STRIP */}
      <View
        style={{
          borderTopWidth: 1,
          borderTopColor: palette.border,
          backgroundColor: palette.surface,
          paddingHorizontal: isCompact ? 16 : 24,
          paddingVertical: 14,
          flexDirection: isCompact ? 'column' : 'row',
          alignItems: isCompact ? 'stretch' : 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        {/* Left: Up to 5 Recently Matured Specimens */}
        <View style={{ flex: isCompact ? undefined : 1, minWidth: 0, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 10.5,
                letterSpacing: 0.7,
                color: palette.inkSoft,
              }}
            >
              RECENT PLANTS
            </Text>
            <Text
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '600',
                fontSize: 11.5,
                color: palette.inkMuted,
              }}
            >
              · {conservatory.totalMatureCount} matured
            </Text>
          </View>

          {recentMatureSpecimens.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingVertical: 2,
              }}
            >
              {recentMatureSpecimens.map((specimen) => {
                const species = PLANT_SPECIES_BY_ID[specimen.speciesId];
                const slotLabel = `${species.name}, Plant #${specimen.plantNumber}, ${CULTIVAR_META[specimen.cultivarTier].name}. View all plants`;
                return (
                  <Pressable
                    key={`plant-slot-${specimen.plantNumber}`}
                    disabled={!onOpenPassport}
                    accessibilityRole={onOpenPassport ? 'button' : 'image'}
                    accessibilityLabel={slotLabel}
                    onPress={() => {
                      if (!onOpenPassport) return;
                      fx.playSound('tap');
                      onOpenPassport();
                    }}
                    style={[
                      {
                        minWidth: 54,
                        minHeight: 56,
                        paddingHorizontal: 4,
                        paddingVertical: 4,
                        borderRadius: 14,
                        backgroundColor: palette.surfaceSubtle,
                        borderWidth: 1,
                        borderColor: palette.border,
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                      onOpenPassport ? webPointerStyle : null,
                    ]}
                  >
                    <LowPolyPlantSpecimen
                      species={species}
                      growthStep={TASKS_PER_PLANT}
                      cultivarTier={specimen.cultivarTier}
                      size={48}
                      instant
                      reduceMotion={fx.reduceMotion}
                    />
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : (
            <Text
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '600',
                fontSize: 12,
                color: palette.inkMuted,
              }}
            >
              Complete {TASKS_PER_PLANT} tasks to preserve your first specimen on the shelf.
            </Text>
          )}
        </View>

        {/* Right: View all plants CTA */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View all plants, ${conservatory.uniqueDiscoveredCount} of ${TOTAL_SPECIES_COUNT} species discovered`}
          disabled={!onOpenPassport}
          onPress={() => {
            if (!onOpenPassport) return;
            fx.playSound('tap');
            onOpenPassport();
          }}
          style={[
            {
              minHeight: 44,
              minWidth: 44,
              paddingHorizontal: 16,
              paddingVertical: 10,
              borderRadius: 14,
              backgroundColor: palette.surfaceSubtle,
              borderWidth: 1.5,
              borderColor: palette.borderStrong,
              borderBottomWidth: 3,
              borderBottomColor: palette.lipNeutral,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              alignSelf: isCompact ? 'stretch' : 'center',
              opacity: onOpenPassport ? 1 : 0.72,
            },
            onOpenPassport ? webPointerStyle : null,
          ]}
        >
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: 13,
              color: palette.ink,
            }}
            numberOfLines={1}
          >
            View all plants ({conservatory.uniqueDiscoveredCount}/{TOTAL_SPECIES_COUNT}) →
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
