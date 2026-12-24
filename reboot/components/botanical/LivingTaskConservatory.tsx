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
import { STUDIO_RADIUS, STUDIO_TYPE, useWorldTheme, type WorldThemeId } from '@/reboot/theme';
import { FilterChip, SegmentBar, TactileButton } from '@/reboot/components/TactileKit';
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
};

const WING_LABELS: Record<PlantWing, string> = {
  tree: 'Tree wing',
  flower: 'Flower wing',
  tropical: 'Tropical wing',
  sculptural: 'Sculptural wing',
};

const WING_FILTER_TABS: readonly { id: 'all' | PlantWing; label: string }[] = [
  { id: 'all', label: 'All (24)' },
  { id: 'tree', label: 'Trees' },
  { id: 'flower', label: 'Flowers' },
  { id: 'tropical', label: 'Tropical' },
  { id: 'sculptural', label: 'Sculptural' },
];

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
  };
}

/** Rare cultivars carry their own colour in the growth bar; an ordinary plant uses ink. */
const CULTIVAR_FILL: Partial<Record<CultivarTier, { light: string; dark: string }>> = {
  golden: { light: '#A56F0A', dark: '#F0B63A' },
  moonlit: { light: '#3566C4', dark: '#6FA3F2' },
  royal: { light: '#6D48C7', dark: '#A879F5' },
};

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
  const cultivarFill = CULTIVAR_FILL[activePlant.cultivarTier];
  const growthColor = cultivarFill ? cultivarFill[palette.isDark ? 'dark' : 'light'] : palette.ink;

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

  const justMaturedSpecies = justMaturedSpecimen
    ? PLANT_SPECIES_BY_ID[justMaturedSpecimen.speciesId]
    : null;

  const facts = [
    `Plant ${activePlant.plantNumber}`,
    WING_LABELS[activePlant.species.wing].toLowerCase(),
    activePlant.cycle >= 2
      ? `${CULTIVAR_META[activePlant.cultivarTier].badgeLabel.toLowerCase()} cultivar`
      : null,
    activePlant.isBrandNewDiscovery ? 'new species' : null,
  ].filter(Boolean);
  const remainingCopy = `${activePlant.tasksRemaining} ${
    activePlant.tasksRemaining === 1 ? 'task' : 'tasks'
  } until full bloom. Growth carries over from day to day.`;
  const quiet = { ...STUDIO_TYPE.label, color: palette.inkSoft } as const;

  const openPassport = () => {
    fx.playSound('tap');
    onOpenPassport?.();
  };

  const webPointerStyle: ViewStyle | null =
    Platform.OS === 'web' ? { cursor: 'pointer', userSelect: 'none' } : null;

  const stageHeight = isWide ? 300 : 260;
  const specimenSize = stageHeight - 40;

  return (
    <View style={{ paddingBottom: 20, gap: 24 }}>
      {/* Glasshouse stage */}
      <View
        style={{
          height: stageHeight,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'flex-end',
          paddingBottom: 14,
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

      <View style={{ paddingHorizontal: 20, gap: 24 }}>
        <View style={{ gap: 12 }}>
          <View style={{ gap: 3 }}>
            <Text style={quiet}>{facts.join(', ')}</Text>
            <Text style={{ ...STUDIO_TYPE.section, color: palette.ink }}>
              {activePlant.species.name}
            </Text>
            <Text style={quiet}>{activePlant.species.latinName}</Text>
          </View>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`Botanical growth progress: Stage ${activePlant.growthStep} of ${TASKS_PER_PLANT}, ${activePlant.stageTitle}`}
            accessibilityValue={{ min: 0, max: TASKS_PER_PLANT, now: activePlant.growthStep }}
          >
            <SegmentBar
              total={TASKS_PER_PLANT}
              filled={activePlant.growthStep}
              color={growthColor}
            />
          </View>
          <View style={{ gap: 2 }}>
            <Text style={{ ...STUDIO_TYPE.name, color: palette.ink }}>
              Stage {activePlant.growthStep} of {TASKS_PER_PLANT}, {activePlant.stageTitle}
            </Text>
            <Text style={quiet}>{remainingCopy}</Text>
            {conservatory.completedTodayCount > 0 ? (
              <Text style={quiet}>{conservatory.completedTodayCount} done today</Text>
            ) : null}
          </View>
        </View>

        {justMaturedSpecimen && justMaturedSpecies ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 14,
              borderRadius: STUDIO_RADIUS.card,
              backgroundColor: palette.plant,
            }}
          >
            <LowPolyPlantSpecimen
              species={justMaturedSpecies}
              growthStep={TASKS_PER_PLANT}
              cultivarTier={justMaturedSpecimen.cultivarTier}
              size={64}
              instant
              reduceMotion={fx.reduceMotion}
            />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={{ ...STUDIO_TYPE.name, color: palette.plantInk }}>
                {justMaturedSpecies.name} is in full bloom
              </Text>
              <Text style={{ ...STUDIO_TYPE.label, color: palette.plantSoft }}>
                It joined your collection. Plant {activePlant.plantNumber} is potted and ready.
              </Text>
            </View>
          </View>
        ) : null}

        {/* From the second round of species on, a new pot can hold any seed. */}
        {conservatory.canChooseNextSeed ? (
          <View style={{ gap: 12 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                seedDrawerOpen
                  ? 'Collapse Choose Next Seed drawer'
                  : 'Expand Choose Next Seed drawer'
              }
              aria-expanded={seedDrawerOpen}
              onPress={() => {
                fx.playSound('tap');
                setSeedDrawerOpen((open) => !open);
              }}
              style={[
                {
                  minHeight: 64,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: STUDIO_RADIUS.card,
                  backgroundColor: palette.surface,
                },
                webPointerStyle,
              ]}
            >
              <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                <Text style={{ ...STUDIO_TYPE.name, color: palette.ink }}>
                  Choose your next seed
                </Text>
                <Text style={quiet}>Any of {TOTAL_SPECIES_COUNT} species, or a surprise</Text>
              </View>
              <Ionicons
                name={seedDrawerOpen ? 'chevron-up' : 'chevron-down'}
                size={20}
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
              <View style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 2 }}>
                  {WING_FILTER_TABS.map((tab) => (
                    <FilterChip
                      key={tab.id}
                      label={tab.label}
                      accessibilityLabel={`Filter seeds by ${tab.label}`}
                      active={wingFilter === tab.id}
                      onPress={() => setWingFilter(tab.id)}
                    />
                  ))}
                </View>
                <TactileButton
                  label="Surprise me"
                  accessibilityLabel="Select Conservatory Surprise automatic species rotation"
                  tone="surface"
                  onPress={() => {
                    void selectSeed(null);
                    setSeedDrawerOpen(false);
                  }}
                />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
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
                            width: isCompact ? '31%' : 112,
                            minWidth: 92,
                            minHeight: 116,
                            flexGrow: isCompact ? 1 : 0,
                            paddingVertical: 10,
                            paddingHorizontal: 6,
                            borderRadius: STUDIO_RADIUS.control,
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            backgroundColor: palette.surface,
                            borderWidth: 2,
                            borderColor: isSelected ? palette.ink : 'transparent',
                          },
                          webPointerStyle,
                        ]}
                      >
                        <LowPolyPlantSpecimen
                          species={species}
                          growthStep={TASKS_PER_PLANT}
                          cultivarTier={activePlant.cultivarTier}
                          size={60}
                          instant
                          reduceMotion={fx.reduceMotion}
                        />
                        <Text
                          style={{
                            ...STUDIO_TYPE.label,
                            fontSize: 13,
                            lineHeight: 17,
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

        <View style={{ gap: 12 }}>
          <View style={{ gap: 2 }}>
            <Text style={{ ...STUDIO_TYPE.name, color: palette.ink }}>Recent plants</Text>
            <Text style={quiet}>
              {recentMatureSpecimens.length > 0
                ? `${conservatory.totalMatureCount} fully grown`
                : `Complete ${TASKS_PER_PLANT} tasks to grow your first one.`}
            </Text>
          </View>
          {recentMatureSpecimens.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {recentMatureSpecimens.map((specimen) => {
                const species = PLANT_SPECIES_BY_ID[specimen.speciesId];
                return (
                  <Pressable
                    key={`plant-slot-${specimen.plantNumber}`}
                    disabled={!onOpenPassport}
                    accessibilityRole={onOpenPassport ? 'button' : 'image'}
                    accessibilityLabel={`${species.name}, Plant #${specimen.plantNumber}, ${CULTIVAR_META[specimen.cultivarTier].name}. View all plants`}
                    onPress={openPassport}
                    style={[
                      {
                        width: 84,
                        height: 84,
                        borderRadius: STUDIO_RADIUS.control,
                        backgroundColor: palette.surface,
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
                      size={68}
                      instant
                      reduceMotion={fx.reduceMotion}
                    />
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
          {onOpenPassport ? (
            <TactileButton
              label={`View all plants (${conservatory.uniqueDiscoveredCount} of ${TOTAL_SPECIES_COUNT})`}
              accessibilityLabel={`View all plants, ${conservatory.uniqueDiscoveredCount} of ${TOTAL_SPECIES_COUNT} species discovered`}
              tone="surface"
              fullWidth
              onPress={onOpenPassport}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}
