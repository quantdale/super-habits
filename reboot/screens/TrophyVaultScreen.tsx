import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { STUDIO_ART } from '@/reboot/assets';
import { GlossyProgressBar, KickerLabel, TactileCard } from '@/reboot/components/TactileKit';
import { useGamification } from '@/features/gamification/gamificationContext';
import type { QuestMetric } from '@/features/gamification/gamification.types';
import { MONUMENTS_BY_ID, type MonumentId } from '@/reboot/progression/almanacCatalog';
import type { AlmanacCollectionEntry } from '@/reboot/progression/almanacEngine';
import {
  getFestivalOccurrencesForYear,
  getUpcomingFestivals,
  type FestivalId,
} from '@/reboot/progression/festivalCalendar';
import {
  CULTIVAR_META,
  CYCLE_1_DISCOVERY_ORDER,
  PLANT_SPECIES_BY_ID,
  type CultivarTier,
  type PlantSpeciesId,
  type PlantSpeciesMeta,
  type PlantWing,
} from '@/reboot/progression/botanicalCatalog';
import {
  TASKS_PER_PLANT,
  type ActivePlantProgress,
  type CompletedSpecimenRecord,
} from '@/reboot/progression/taskConservatory';
import { MonumentMedallion } from '@/reboot/components/monument3d/MonumentMedallion';
import { MonumentInspectorModal } from '@/reboot/components/monument3d/MonumentInspectorModal';
import { LowPolyPlantSpecimen } from '@/reboot/components/botanical/LowPolyPlantSpecimen';

type VaultTabId = 'almanac' | 'festivals' | 'conservatory' | 'rhythm';
type WingFilterId = 'all' | PlantWing;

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

const CULTIVAR_RANK: Record<CultivarTier, number> = {
  classic: 0,
  golden: 1,
  moonlit: 2,
  royal: 3,
};

const CULTIVAR_ORDER: readonly CultivarTier[] = ['classic', 'golden', 'moonlit', 'royal'];

const WING_LABELS: Record<PlantWing, string> = {
  tree: 'Trees',
  flower: 'Flowers',
  tropical: 'Tropicals',
  sculptural: 'Sculptural',
};

const WING_FILTERS: readonly { id: WingFilterId; label: string }[] = [
  { id: 'all', label: 'All (24)' },
  { id: 'tree', label: 'Trees' },
  { id: 'flower', label: 'Flowers' },
  { id: 'tropical', label: 'Tropicals' },
  { id: 'sculptural', label: 'Sculptural' },
];

const DISCOVERY_ORDER_BY_ID: Record<PlantSpeciesId, number> = Object.fromEntries(
  CYCLE_1_DISCOVERY_ORDER.map((speciesId, idx) => [speciesId, idx + 1]),
) as Record<PlantSpeciesId, number>;

function weekdayLetter(dateKey: string): string {
  const parts = dateKey.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return ['S', 'M', 'T', 'W', 'T', 'F', 'S'][d.getDay()] ?? '';
}

function formatMonthDay(dateKey: string | null | undefined): string {
  if (!dateKey) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey;
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = SHORT_MONTHS[monthIdx];
  if (!monthName || !Number.isFinite(day)) return dateKey;
  return `${monthName} ${day}`;
}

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

function formatIsoDateReadable(iso: string | null | undefined): string {
  if (!iso) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return formatDateKeyReadable(iso);
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  const monthName = SHORT_MONTHS[parsed.getMonth()];
  return `${monthName ?? ''} ${parsed.getDate()}, ${parsed.getFullYear()}`;
}

function buildNextFestivalDateMap(todayKey: string): Record<string, string> {
  const yearMatch = /^(\d{4})-/.exec(todayKey);
  const startYear = yearMatch ? Number(yearMatch[1]) : 2026;
  const nextById: Record<string, string> = {};
  for (let y = startYear; y <= startYear + 2; y++) {
    const occurrences = getFestivalOccurrencesForYear(y);
    for (const occ of occurrences) {
      if (occ.endDate < todayKey) continue;
      const candidate = occ.startDate >= todayKey ? occ.startDate : todayKey;
      const existing = nextById[occ.festivalId];
      if (!existing || candidate < existing) {
        nextById[occ.festivalId] = candidate;
      }
    }
  }
  return nextById;
}

function getCultivarPillStyle(
  tier: CultivarTier,
  isDark: boolean,
): { bg: string; fg: string; border: string } {
  switch (tier) {
    case 'golden':
      return isDark
        ? { bg: 'rgba(217, 155, 38, 0.22)', fg: '#FCE08B', border: 'rgba(245, 198, 86, 0.45)' }
        : { bg: '#FDF0D1', fg: '#6E4800', border: '#E4C068' };
    case 'moonlit':
      return isDark
        ? { bg: 'rgba(126, 156, 216, 0.22)', fg: '#C7DCFF', border: 'rgba(160, 192, 248, 0.42)' }
        : { bg: '#E5EEFA', fg: '#234680', border: '#A7C2EB' };
    case 'royal':
      return isDark
        ? { bg: 'rgba(156, 92, 230, 0.24)', fg: '#E1C2FF', border: 'rgba(196, 148, 252, 0.45)' }
        : { bg: '#EFE7FA', fg: '#542694', border: '#C7A9F0' };
    case 'classic':
    default:
      return isDark
        ? { bg: 'rgba(200, 122, 86, 0.22)', fg: '#F5C4A8', border: 'rgba(222, 152, 118, 0.42)' }
        : { bg: '#F2E7DF', fg: '#6B3E26', border: '#D7B9A4' };
  }
}

function FrostedBotanicalSilhouette({ isDark, size = 76 }: { isDark: boolean; size?: number }) {
  const ringFill = isDark ? 'rgba(245, 240, 230, 0.06)' : 'rgba(28, 26, 36, 0.05)';
  const ringStroke = isDark ? 'rgba(245, 240, 230, 0.16)' : 'rgba(28, 26, 36, 0.14)';
  const potLit = isDark ? '#354160' : '#CFD7DF';
  const potShade = isDark ? '#28324B' : '#BAC4CE';
  const leafLit = isDark ? '#425175' : '#C3D0D2';
  const leafShade = isDark ? '#323E5C' : '#AABAC0';

  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle
          cx="50"
          cy="50"
          r="44"
          fill={ringFill}
          stroke={ringStroke}
          strokeWidth={1.5}
          strokeDasharray="4 4"
        />
        {/* Quiet low-poly stoneware pot silhouette */}
        <Polygon points="35,64 65,64 60,82 40,82" fill={potLit} />
        <Polygon points="50,64 65,64 60,82 50,82" fill={potShade} />
        <Polygon points="32,59 68,59 66,64 34,64" fill={potLit} />
        {/* Frosted sprouting botanical silhouette */}
        <Path d="M50,59 L50,36" stroke={leafShade} strokeWidth={3} strokeLinecap="round" />
        <Polygon points="50,48 34,36 42,32 50,41" fill={leafLit} />
        <Polygon points="50,44 66,32 58,28 50,37" fill={leafShade} />
        <Polygon points="50,36 43,22 50,18 57,22" fill={leafLit} />
      </Svg>
    </View>
  );
}

function BotanicalSpecimenModal({
  species,
  specimens,
  activePlant,
  isActiveSpecies,
  onClose,
}: {
  species: PlantSpeciesMeta;
  specimens: CompletedSpecimenRecord[];
  activePlant: ActivePlantProgress;
  isActiveSpecies: boolean;
  onClose: () => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound, reduceMotion } = useRebootFX();
  const { width, height: windowHeight } = useWindowDimensions();

  const isWide = width >= 720;
  const isNarrow = width < 430;
  const isDiscovered = specimens.length > 0;

  const earnedTiers = useMemo(() => {
    const set = new Set<CultivarTier>();
    for (const rec of specimens) {
      set.add(rec.cultivarTier);
    }
    return CULTIVAR_ORDER.filter((t) => set.has(t));
  }, [specimens]);

  const highestTier: CultivarTier =
    earnedTiers.length > 0
      ? earnedTiers[earnedTiers.length - 1]
      : isActiveSpecies
        ? activePlant.cultivarTier
        : 'classic';

  const [selectedTier, setSelectedTier] = useState<CultivarTier>(highestTier);

  // Escape-to-close on web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const displayedTier =
    isDiscovered && earnedTiers.includes(selectedTier) ? selectedTier : highestTier;
  const cultivarMeta = CULTIVAR_META[displayedTier];
  const cultivarPill = getCultivarPillStyle(displayedTier, palette.isDark);

  const matchingSpecimens = useMemo(
    () => specimens.filter((s) => s.cultivarTier === displayedTier),
    [specimens, displayedTier],
  );
  const featuredRecord =
    matchingSpecimens[matchingSpecimens.length - 1] ?? specimens[specimens.length - 1] ?? null;

  const nourishingTasks = featuredRecord
    ? featuredRecord.nourishingTaskTitles
    : isActiveSpecies
      ? activePlant.recentNourishingTasks
      : [];

  const displayGrowthStep = isDiscovered ? TASKS_PER_PLANT : activePlant.growthStep;
  const alcoveBg = palette.isDark ? '#161C31' : '#F6F1E7';

  return (
    <Modal
      visible
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      statusBarTranslucent
      onRequestClose={onClose}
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close botanical specimen modal backdrop"
          onPress={() => {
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

        <View
          accessibilityViewIsModal
          style={{
            width: '100%',
            maxWidth: 640,
            maxHeight: isWide ? Math.min(windowHeight - 48, 820) : windowHeight * 0.92,
            borderRadius: isWide ? 24 : 22,
            borderBottomLeftRadius: isWide ? 24 : 0,
            borderBottomRightRadius: isWide ? 24 : 0,
            backgroundColor: palette.surface,
            borderWidth: 1,
            borderColor: palette.borderStrong,
            overflow: 'hidden',
          }}
        >
          {/* TOP BAR */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              paddingHorizontal: isNarrow ? 16 : 22,
              paddingVertical: 14,
              borderBottomWidth: 1,
              borderBottomColor: palette.border,
              backgroundColor: palette.surface,
            }}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 10.5,
                  letterSpacing: 0.5,
                  textTransform: 'uppercase',
                  color: palette.inkMuted,
                }}
              >
                {WING_LABELS[species.wing]} Wing · Discovery #{DISCOVERY_ORDER_BY_ID[species.id]}
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: isNarrow ? 19 : 22,
                  letterSpacing: -0.35,
                  color: palette.ink,
                }}
              >
                {species.name}
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: SERIF_FONT,
                  fontStyle: 'italic',
                  fontSize: 13.5,
                  color: palette.inkSoft,
                }}
              >
                {species.latinName}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Close ${species.name} details`}
              onPress={() => {
                playSound('tap');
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

          <ScrollView showsVerticalScrollIndicator contentContainerStyle={{ paddingBottom: 26 }}>
            {/* HERO SPECIMEN ALCOVE */}
            <View
              style={{
                alignItems: 'center',
                justifyContent: 'center',
                paddingVertical: 24,
                paddingHorizontal: 20,
                backgroundColor: alcoveBg,
                borderBottomWidth: 1,
                borderBottomColor: palette.border,
                gap: 14,
              }}
            >
              <LowPolyPlantSpecimen
                species={species}
                growthStep={displayGrowthStep}
                cultivarTier={displayedTier}
                size={184}
                instant
                reduceMotion={reduceMotion}
                accessibilityLabel={`${species.name} (${cultivarMeta.name}), growth step ${displayGrowthStep} of ${TASKS_PER_PLANT}`}
              />

              {/* Cultivar selector when multiple cultivar tiers earned */}
              {earnedTiers.length > 1 ? (
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                >
                  {earnedTiers.map((tier) => {
                    const active = tier === displayedTier;
                    const pill = getCultivarPillStyle(tier, palette.isDark);
                    return (
                      <Pressable
                        key={tier}
                        accessibilityRole="button"
                        accessibilityLabel={`View ${CULTIVAR_META[tier].name} cultivar`}
                        accessibilityState={{ selected: active }}
                        onPress={() => {
                          playSound('tick');
                          setSelectedTier(tier);
                        }}
                        style={[
                          {
                            minHeight: 44,
                            paddingHorizontal: 14,
                            borderRadius: 999,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: active ? pill.bg : palette.surface,
                            borderWidth: 1.5,
                            borderColor: active ? pill.border : palette.borderStrong,
                          },
                          Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                        ]}
                      >
                        <Text
                          style={{
                            fontFamily: MONO_FONT,
                            fontWeight: '800',
                            fontSize: 11.5,
                            color: active ? pill.fg : palette.inkSoft,
                          }}
                        >
                          {CULTIVAR_META[tier].badgeLabel}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor: cultivarPill.bg,
                    borderWidth: 1,
                    borderColor: cultivarPill.border,
                  }}
                >
                  <Ionicons name="leaf" size={13} color={cultivarPill.fg} />
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 11.5,
                      color: cultivarPill.fg,
                    }}
                  >
                    {cultivarMeta.name}
                    {isDiscovered
                      ? ` · Grown ${specimens.length}×`
                      : ` · Growing ${activePlant.growthStep}/${TASKS_PER_PLANT}`}
                  </Text>
                </View>
              )}
            </View>

            {/* EDITORIAL BOTANICAL STORY & CULTIVATION RECORD */}
            <View style={{ paddingHorizontal: isNarrow ? 16 : 22, paddingTop: 18, gap: 16 }}>
              <View style={{ gap: 6 }}>
                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 16,
                    color: palette.ink,
                  }}
                >
                  {species.tagline}
                </Text>
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontSize: 14,
                    lineHeight: 21,
                    color: palette.inkSoft,
                  }}
                >
                  {species.discoveryNote}
                </Text>
              </View>

              {/* Cultivar Lineage & Timeline Card */}
              <View
                style={{
                  padding: 16,
                  borderRadius: 16,
                  backgroundColor: palette.surfaceSubtle,
                  borderWidth: 1,
                  borderColor: palette.border,
                  gap: 10,
                }}
              >
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 10.5,
                    letterSpacing: 0.45,
                    color: palette.inkMuted,
                  }}
                >
                  CULTIVAR LINEAGE & RECORD
                </Text>

                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontSize: 13.5,
                    lineHeight: 20,
                    color: palette.inkSoft,
                  }}
                >
                  {cultivarMeta.description}
                </Text>

                {featuredRecord ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      gap: 12,
                      paddingTop: 6,
                      borderTopWidth: 1,
                      borderTopColor: palette.border,
                    }}
                  >
                    <View style={{ minWidth: 120 }}>
                      <Text
                        style={{
                          fontFamily: MONO_FONT,
                          fontWeight: '700',
                          fontSize: 10,
                          color: palette.inkMuted,
                        }}
                      >
                        CULTIVATED
                      </Text>
                      <Text
                        style={{
                          fontFamily: SANS_FONT,
                          fontWeight: '700',
                          fontSize: 13,
                          color: palette.ink,
                          marginTop: 2,
                        }}
                      >
                        {formatIsoDateReadable(featuredRecord.startedAt)} →{' '}
                        {formatIsoDateReadable(featuredRecord.maturedAt)}
                      </Text>
                    </View>
                    <View>
                      <Text
                        style={{
                          fontFamily: MONO_FONT,
                          fontWeight: '700',
                          fontSize: 10,
                          color: palette.inkMuted,
                        }}
                      >
                        VESSEL
                      </Text>
                      <Text
                        style={{
                          fontFamily: MONO_FONT,
                          fontWeight: '800',
                          fontSize: 13,
                          color: palette.ink,
                          marginTop: 2,
                        }}
                      >
                        #{featuredRecord.plantNumber} · Cycle {featuredRecord.cycle}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <View
                    style={{
                      paddingTop: 6,
                      borderTopWidth: 1,
                      borderTopColor: palette.border,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '700',
                        fontSize: 13,
                        color: palette.ink,
                      }}
                    >
                      Active Vessel #{activePlant.plantNumber} · Step {activePlant.growthStep} of{' '}
                      {TASKS_PER_PLANT} ({activePlant.stageTitle})
                    </Text>
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontSize: 12.5,
                        color: palette.inkSoft,
                        marginTop: 2,
                      }}
                    >
                      {activePlant.stageSubtitle}
                    </Text>
                  </View>
                )}

                {isDiscovered && isActiveSpecies ? (
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '700',
                      fontSize: 11.5,
                      color: palette.isDark ? '#8EF0BD' : palette.greenDeep,
                    }}
                  >
                    Currently growing again · Vessel #{activePlant.plantNumber} (
                    {activePlant.growthStep}/{TASKS_PER_PLANT})
                  </Text>
                ) : null}
              </View>

              {/* Real-life tasks that nourished this specimen */}
              <View
                style={{
                  padding: 16,
                  borderRadius: 16,
                  backgroundColor: palette.surfaceRaised,
                  borderWidth: 1,
                  borderColor: palette.border,
                  gap: 10,
                }}
              >
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 10.5,
                    letterSpacing: 0.45,
                    color: palette.inkMuted,
                  }}
                >
                  NOURISHED BY YOUR TASKS
                </Text>

                {nourishingTasks.length > 0 ? (
                  <View style={{ gap: 8 }}>
                    {nourishingTasks.map((title, idx) => (
                      <View
                        key={`${title}-${idx}`}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}
                      >
                        <Ionicons
                          name="checkmark-circle"
                          size={16}
                          color={palette.isDark ? '#8EF0BD' : palette.green}
                        />
                        <Text
                          style={{
                            flex: 1,
                            fontFamily: SANS_FONT,
                            fontSize: 13.5,
                            color: palette.ink,
                          }}
                        >
                          {title}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text
                    style={{
                      fontFamily: SERIF_FONT,
                      fontStyle: 'italic',
                      fontSize: 13.5,
                      color: palette.inkSoft,
                    }}
                  >
                    Complete tasks in Tasks to press the first roots into this conservatory vessel.
                  </Text>
                )}
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function TrophyVaultScreen() {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const { snapshot } = useGamification();
  const { playSound, reduceMotion } = useRebootFX();
  const { width } = useWindowDimensions();

  const isWide = width >= 860;
  const isNarrow = width < 430;
  const gridCols = width >= 1220 ? 4 : width >= 680 ? 3 : 2;
  const gridGap = isNarrow ? 10 : 12;
  const cardWidthPct = gridCols === 4 ? '23.4%' : gridCols === 3 ? '31.5%' : '48%';

  const [vaultTab, setVaultTab] = useState<VaultTabId>('almanac');
  const [wingFilter, setWingFilter] = useState<WingFilterId>('all');
  const [inspectedMonumentId, setInspectedMonumentId] = useState<MonumentId | null>(null);
  const [inspectedSpeciesId, setInspectedSpeciesId] = useState<PlantSpeciesId | null>(null);

  const last7 = useMemo(() => {
    return data.mosaic28.slice(-7).map((c) => ({
      dateKey: c.dateKey,
      label: weekdayLetter(c.dateKey),
      active: c.intensity > 0,
      isToday: c.dateKey === data.todayKey,
    }));
  }, [data.mosaic28, data.todayKey]);

  const activeDaysLast7 = useMemo(() => last7.filter((d) => d.active).length, [last7]);

  const activeDays28 = useMemo(
    () => data.mosaic28.filter((c) => c.intensity > 0).length,
    [data.mosaic28],
  );

  const bestStreak = Math.max(snapshot?.streak.longest ?? 0, data.streakDays);

  const upcomingFestivals = useMemo(() => getUpcomingFestivals(data.todayKey, 3), [data.todayKey]);

  const nextFestivalDateById = useMemo(
    () => buildNextFestivalDateMap(data.todayKey),
    [data.todayKey],
  );

  const activeFestivalIdSet = useMemo(
    () => new Set<FestivalId>(data.almanacToday.activeFestivals.map((m) => m.festivalId)),
    [data.almanacToday.activeFestivals],
  );

  const specimensBySpecies = useMemo(() => {
    const map: Partial<Record<PlantSpeciesId, CompletedSpecimenRecord[]>> = {};
    for (const rec of data.taskConservatory.matureSpecimens) {
      const existing = map[rec.speciesId];
      if (existing) {
        existing.push(rec);
      } else {
        map[rec.speciesId] = [rec];
      }
    }
    return map;
  }, [data.taskConservatory.matureSpecimens]);

  const filteredSpecies = useMemo(() => {
    const ordered = CYCLE_1_DISCOVERY_ORDER.map((id) => PLANT_SPECIES_BY_ID[id]);
    if (wingFilter === 'all') return ordered;
    return ordered.filter((sp) => sp.wing === wingFilter);
  }, [wingFilter]);

  // Accessible theme-calibrated accent pairs (WCAG AA >= 4.5:1 across all 4 world themes)
  const activeTabBg = palette.isDark ? palette.coralDeep : palette.coral;
  const activeTabBorder = palette.isDark ? '#8C2D19' : palette.coralDeep;
  const activeWingBg = palette.isDark ? '#166B41' : palette.green;
  const activeWingBorder = palette.isDark ? '#0E4C2D' : palette.greenDeep;
  const amberBadgeBg = palette.isDark ? 'rgba(245, 181, 68, 0.18)' : '#FBF1DB';
  const amberBadgeFg = palette.isDark ? '#FCE29B' : '#6E4500';
  const unlockedPillBg = palette.isDark ? 'rgba(56, 196, 126, 0.18)' : palette.greenSoft;
  const unlockedPillFg = palette.isDark ? '#8EF0BD' : palette.greenDeep;
  const todayPillBg = palette.isDark ? 'rgba(235, 104, 76, 0.20)' : palette.coralSoft;
  const todayPillFg = palette.isDark ? '#FFB8A8' : palette.coralDeep;

  const questVisual = (
    metric: QuestMetric,
  ): {
    color: string;
    textColor: string;
    iconFg: string;
    icon: 'leaf' | 'checkmark-circle' | 'timer' | 'barbell' | 'restaurant' | 'flash';
  } => {
    const darkAccentIcon = palette.isDark ? '#121526' : '#FFFFFF';
    switch (metric) {
      case 'habit_checkins':
        return {
          color: palette.green,
          textColor: palette.isDark ? '#8EF0BD' : palette.greenDeep,
          iconFg: darkAccentIcon,
          icon: 'leaf',
        };
      case 'todos_completed':
      case 'plan_committed':
        return {
          color: palette.blue,
          textColor: palette.isDark ? '#A8C6FF' : palette.blueDeep,
          iconFg: darkAccentIcon,
          icon: 'checkmark-circle',
        };
      case 'focus_sessions':
      case 'focus_minutes':
        return {
          color: palette.violet,
          textColor: palette.isDark ? '#CBB8FF' : palette.violetDeep,
          iconFg: darkAccentIcon,
          icon: 'timer',
        };
      case 'workouts':
        return {
          color: palette.coral,
          textColor: palette.isDark ? '#FFB4A2' : palette.coralDeep,
          iconFg: darkAccentIcon,
          icon: 'barbell',
        };
      case 'meals_logged':
        return {
          color: palette.amber,
          textColor: amberBadgeFg,
          iconFg: '#17141F',
          icon: 'restaurant',
        };
      case 'xp_earned':
      default:
        return {
          color: palette.coral,
          textColor: palette.isDark ? '#FFB4A2' : palette.coralDeep,
          iconFg: darkAccentIcon,
          icon: 'flash',
        };
    }
  };

  const hasLedgerQuests = (snapshot?.quests?.length ?? 0) > 0;
  const dailyQuests = hasLedgerQuests
    ? (snapshot?.quests ?? []).map((q) => {
        const visual = questVisual(q.metric);
        return {
          id: q.id,
          title: q.title,
          current: Math.min(q.target, q.progress),
          target: q.target,
          xp: q.xpReward,
          statusLabel: q.paid ? 'Claimed!' : q.complete ? 'Completed' : 'in progress',
          color: visual.color,
          textColor: visual.textColor,
          iconFg: visual.iconFg,
          icon: visual.icon,
        };
      })
    : [
        {
          id: 'm-habits',
          title: 'Complete 3 Due Habits',
          current: Math.min(3, data.habitsDoneToday),
          target: 3,
          xp: null as number | null,
          statusLabel: data.habitsDoneToday >= 3 ? 'Goal met' : 'in progress',
          color: palette.green,
          textColor: palette.isDark ? '#8EF0BD' : palette.greenDeep,
          iconFg: palette.isDark ? '#121526' : '#FFFFFF',
          icon: 'leaf' as const,
        },
        {
          id: 'm-focus',
          title: 'Bank 25 Minutes of Focus',
          current: Math.min(25, data.focusMinutesToday),
          target: 25,
          xp: null as number | null,
          statusLabel: data.focusMinutesToday >= 25 ? 'Goal met' : 'in progress',
          color: palette.violet,
          textColor: palette.isDark ? '#CBB8FF' : palette.violetDeep,
          iconFg: palette.isDark ? '#121526' : '#FFFFFF',
          icon: 'timer' as const,
        },
        {
          id: 'm-fuel',
          title: 'Log 2 Meals',
          current: Math.min(2, data.calorieEntries.length),
          target: 2,
          xp: null as number | null,
          statusLabel: data.calorieEntries.length >= 2 ? 'Goal met' : 'in progress',
          color: palette.amber,
          textColor: amberBadgeFg,
          iconFg: '#17141F',
          icon: 'restaurant' as const,
        },
      ];

  const { calendarEarnedCount, festivalEarnedCount } = data.almanacCollection;
  const { uniqueDiscoveredCount, totalMatureCount, activePlant } = data.taskConservatory;

  const inspectedMonumentEntry: AlmanacCollectionEntry | null = inspectedMonumentId
    ? (data.almanacCollection.byMonumentId[inspectedMonumentId] ?? null)
    : null;

  const isInspectingLiveUnsealedToday =
    inspectedMonumentId !== null &&
    inspectedMonumentId === data.almanacToday.activeMonument.id &&
    !inspectedMonumentEntry?.unlocked;

  const inspectedSpeciesMeta: PlantSpeciesMeta | null = inspectedSpeciesId
    ? (PLANT_SPECIES_BY_ID[inspectedSpeciesId] ?? null)
    : null;

  const openMonument = (monumentId: MonumentId) => {
    playSound('tap');
    setInspectedMonumentId(monumentId);
  };

  const openSpecies = (speciesId: PlantSpeciesId) => {
    playSound('tap');
    setInspectedSpeciesId(speciesId);
  };

  return (
    <View style={{ gap: 22 }}>
      {/* HEADER */}
      <View>
        <Text
          style={{
            fontFamily: DISPLAY_FONT,
            fontWeight: '800',
            fontSize: isNarrow ? 26 : 30,
            letterSpacing: -0.8,
            color: palette.ink,
          }}
        >
          Passport
        </Text>
        <Text
          style={{
            fontFamily: SERIF_FONT,
            fontStyle: 'italic',
            fontSize: 14,
            color: palette.inkSoft,
            marginTop: 2,
          }}
        >
          Your permanent collection of architecture built, seasons marked, and specimens grown.
        </Text>
      </View>

      {/* HERO PASSPORT SUMMARY */}
      <TactileCard
        variant="hero"
        style={{
          overflow: 'hidden',
          flexDirection: isWide ? 'row' : 'column',
          alignItems: 'stretch',
          backgroundColor: palette.isDark ? '#1A1E34' : '#FDF8EE',
        }}
      >
        <View
          style={{
            width: isWide ? 228 : '100%',
            height: isWide ? undefined : 158,
            minHeight: isWide ? 220 : 158,
            overflow: 'hidden',
            backgroundColor: palette.isDark ? '#14192C' : '#F5EFE5',
          }}
        >
          <Image
            source={STUDIO_ART.passportMonument}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
          />
        </View>

        <View
          style={{
            flex: 1,
            width: '100%',
            padding: isNarrow ? 18 : 24,
            justifyContent: 'center',
            gap: 14,
          }}
        >
          {/* Streak + Level Row */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: isNarrow ? 40 : 46,
                  color: palette.ink,
                  letterSpacing: -2,
                }}
              >
                {data.streakDays}
              </Text>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: isNarrow ? 19 : 21,
                  color: palette.coral,
                }}
              >
                day streak
              </Text>
            </View>

            <View
              style={{
                paddingHorizontal: 13,
                paddingVertical: 7,
                borderRadius: 999,
                backgroundColor: amberBadgeBg,
                borderWidth: 1,
                borderColor: palette.isDark
                  ? 'rgba(245, 181, 68, 0.34)'
                  : 'rgba(181, 118, 13, 0.24)',
              }}
            >
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 12.5,
                  color: amberBadgeFg,
                }}
              >
                LEVEL {data.level} • {data.xpTotal} XP
              </Text>
            </View>
          </View>

          <GlossyProgressBar ratio={data.levelProgress} color={palette.amber} height={12} />

          {/* Calm Essential Momentum Row (Total XP · Best streak · This week) */}
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: isNarrow ? 14 : 22,
            }}
          >
            <View>
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 11.5,
                  color: palette.inkMuted,
                }}
              >
                Total XP
              </Text>
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 14.5,
                  color: palette.ink,
                }}
              >
                {data.xpTotal}
              </Text>
            </View>

            <View>
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 11.5,
                  color: palette.inkMuted,
                }}
              >
                Best streak
              </Text>
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 14.5,
                  color: palette.ink,
                }}
              >
                {bestStreak}d
              </Text>
            </View>

            <View>
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 11.5,
                  color: palette.inkMuted,
                }}
              >
                This week
              </Text>
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 14.5,
                  color: palette.ink,
                }}
              >
                {activeDaysLast7}/7 days
              </Text>
            </View>
          </View>

          {/* 7-Day Volt Strip */}
          <View
            accessible
            accessibilityLabel={`${activeDaysLast7} active ${activeDaysLast7 === 1 ? 'day' : 'days'} in the last week`}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              gap: isNarrow ? 4 : 6,
            }}
          >
            {last7.map((d) => (
              <View key={d.dateKey} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
                <View
                  style={{
                    width: isNarrow ? 34 : 38,
                    height: isNarrow ? 34 : 38,
                    borderRadius: 999,
                    backgroundColor: d.active ? palette.volt : palette.surfaceSubtle,
                    borderWidth: d.isToday ? 2.5 : 1,
                    borderColor: d.isToday ? palette.ink : palette.border,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons
                    name="flash"
                    size={isNarrow ? 15 : 17}
                    color={d.active ? '#171B04' : palette.inkMuted}
                  />
                </View>
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: d.isToday ? '800' : '600',
                    fontSize: 11.5,
                    color: d.isToday ? palette.ink : palette.inkMuted,
                  }}
                >
                  {d.label}
                </Text>
              </View>
            ))}
          </View>

          {/* Uncluttered 3-Pill Permanent Collection Counter */}
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: 8,
              paddingTop: 10,
              borderTopWidth: 1,
              borderTopColor: palette.border,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: palette.surfaceSubtle,
                borderWidth: 1,
                borderColor: palette.border,
              }}
            >
              <Ionicons name="business-outline" size={13} color={palette.inkSoft} />
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 12,
                  color: palette.inkSoft,
                }}
              >
                Almanac:{' '}
                <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', color: palette.ink }}>
                  {calendarEarnedCount}/31
                </Text>
              </Text>
            </View>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: palette.surfaceSubtle,
                borderWidth: 1,
                borderColor: palette.border,
              }}
            >
              <Ionicons name="sparkles-outline" size={13} color={palette.inkSoft} />
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 12,
                  color: palette.inkSoft,
                }}
              >
                Festivals:{' '}
                <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', color: palette.ink }}>
                  {festivalEarnedCount}/22
                </Text>
              </Text>
            </View>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: palette.surfaceSubtle,
                borderWidth: 1,
                borderColor: palette.border,
              }}
            >
              <Ionicons name="leaf-outline" size={13} color={palette.inkSoft} />
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 12,
                  color: palette.inkSoft,
                }}
              >
                Botanicals:{' '}
                <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', color: palette.ink }}>
                  {uniqueDiscoveredCount}/24
                </Text>
                {totalMatureCount > 24 ? (
                  <Text
                    style={{ fontFamily: MONO_FONT, fontWeight: '700', color: palette.inkSoft }}
                  >
                    {' '}
                    · {totalMatureCount} grown
                  </Text>
                ) : null}
              </Text>
            </View>
          </View>
        </View>
      </TactileCard>

      {/* CLEAN 4-TAB PASSPORT SWITCHER */}
      <View
        accessibilityRole="tablist"
        accessibilityLabel="Passport permanent collection views"
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 8,
        }}
      >
        {(
          [
            {
              id: 'almanac',
              label: 'Almanac (31)',
              a11y: `Almanac, ${calendarEarnedCount} of 31 calendar monuments earned`,
              icon: 'business-outline',
            },
            {
              id: 'festivals',
              label: 'Festivals (22)',
              a11y: `Festivals, ${festivalEarnedCount} of 22 annual festival monuments earned`,
              icon: 'sparkles-outline',
            },
            {
              id: 'conservatory',
              label: 'Conservatory',
              a11y: `Conservatory, ${uniqueDiscoveredCount} of 24 botanical species discovered`,
              icon: 'leaf-outline',
            },
            {
              id: 'rhythm',
              label: 'Rhythm',
              a11y: `Rhythm, 28-day map and daily quests`,
              icon: 'calendar-outline',
            },
          ] as const
        ).map((tab) => {
          const active = vaultTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              accessibilityRole="tab"
              accessibilityLabel={tab.a11y}
              accessibilityState={{ selected: active }}
              onPress={() => {
                playSound('tick');
                setVaultTab(tab.id);
              }}
              style={[
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 7,
                  minHeight: 44,
                  paddingHorizontal: isNarrow ? 13 : 16,
                  paddingVertical: 10,
                  borderRadius: 14,
                  flexGrow: isNarrow ? 1 : 0,
                  backgroundColor: active ? activeTabBg : palette.surfaceRaised,
                  borderWidth: 1.5,
                  borderColor: active ? activeTabBorder : palette.borderStrong,
                  borderBottomWidth: active ? 4 : 3,
                  borderBottomColor: active ? activeTabBorder : palette.lipNeutral,
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Ionicons name={tab.icon} size={15} color={active ? '#FFFFFF' : palette.inkSoft} />
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '800',
                  fontSize: 13,
                  color: active ? '#FFFFFF' : palette.ink,
                }}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* ================================================================= */}
      {/* TAB 1: ALMANAC (31 CALENDAR MONUMENTS)                            */}
      {/* ================================================================= */}
      {vaultTab === 'almanac' ? (
        <View style={{ gap: 16 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <View style={{ flex: 1, minWidth: 200 }}>
              <KickerLabel color={palette.coral}>ARCHITECTURAL ALMANAC · DAYS 1–31</KickerLabel>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 22,
                  color: palette.ink,
                  marginTop: 2,
                }}
              >
                Calendar Monuments
              </Text>
              <Text
                style={{
                  fontFamily: SERIF_FONT,
                  fontStyle: 'italic',
                  fontSize: 13.5,
                  color: palette.inkSoft,
                  marginTop: 2,
                }}
              >
                Every day of the month returns gently — tap any plaque to inspect in 3D.
              </Text>
            </View>
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 13,
                color: palette.inkSoft,
              }}
            >
              {calendarEarnedCount}/31 sealed
            </Text>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: gridGap }}>
            {data.almanacCollection.calendarEntries.map((entry) => {
              const m = entry.monument;
              const day = m.dayOfMonth ?? 1;
              const isTodaysBuild =
                data.almanacToday.activeMonument.id === m.id ||
                data.almanacToday.calendarMonument.id === m.id;
              const hasFullRadiance = entry.unlocked && entry.bestEmbellishmentTier >= 4;
              const earnedCaption =
                entry.timesEarned > 1
                  ? `Built ${entry.timesEarned}×`
                  : entry.firstEarnedDate
                    ? formatMonthDay(entry.firstEarnedDate)
                    : 'Built 1×';

              const a11yLabel = `Day ${day}: ${m.name}, ${m.regionTag}. ${
                entry.unlocked
                  ? `Sealed, built ${entry.timesEarned} ${entry.timesEarned === 1 ? 'time' : 'times'}${hasFullRadiance ? ', full radiance' : ''}`
                  : isTodaysBuild
                    ? "Today's build"
                    : `Blueprint preview, returns on Day ${day}`
              }. Open 3D inspector.`;

              return (
                <Pressable
                  key={m.id}
                  accessibilityRole="button"
                  accessibilityLabel={a11yLabel}
                  onPress={() => openMonument(m.id)}
                  style={[
                    {
                      width: cardWidthPct,
                      minHeight: 44,
                      borderRadius: 20,
                      padding: isNarrow ? 12 : 14,
                      backgroundColor: palette.surfaceRaised,
                      borderWidth: isTodaysBuild ? 2 : 1.5,
                      borderColor: isTodaysBuild
                        ? palette.coral
                        : entry.unlocked
                          ? palette.borderStrong
                          : palette.border,
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  {/* Top meta row */}
                  <View
                    style={{
                      width: '100%',
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 4,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 10.5,
                        color: isTodaysBuild ? todayPillFg : palette.inkMuted,
                      }}
                    >
                      Day {day}
                    </Text>

                    {hasFullRadiance ? (
                      <View
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 99,
                          backgroundColor: '#E09F24',
                          borderWidth: 1.5,
                          borderColor: palette.surfaceRaised,
                        }}
                      />
                    ) : entry.unlocked ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={14}
                        color={palette.isDark ? '#8EF0BD' : palette.green}
                      />
                    ) : null}
                  </View>

                  <MonumentMedallion
                    monument={m}
                    size={74}
                    locked={!entry.unlocked}
                    embellishmentTier={entry.bestEmbellishmentTier}
                  />

                  <View style={{ alignItems: 'center', gap: 2, width: '100%' }}>
                    <Text
                      numberOfLines={2}
                      style={{
                        fontFamily: DISPLAY_FONT,
                        fontWeight: '800',
                        fontSize: isNarrow ? 13 : 14,
                        lineHeight: isNarrow ? 17 : 18,
                        color: palette.ink,
                        textAlign: 'center',
                      }}
                    >
                      {m.name}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: SANS_FONT,
                        fontSize: 11.5,
                        color: palette.inkMuted,
                        textAlign: 'center',
                      }}
                    >
                      {m.regionTag}
                    </Text>
                  </View>

                  {/* Footer status pill */}
                  {entry.unlocked ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 9,
                        paddingVertical: 4,
                        borderRadius: 999,
                        backgroundColor: unlockedPillBg,
                      }}
                    >
                      {hasFullRadiance ? (
                        <View
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: 99,
                            backgroundColor: '#E09F24',
                          }}
                        />
                      ) : null}
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: MONO_FONT,
                          fontWeight: '800',
                          fontSize: 10.5,
                          color: unlockedPillFg,
                        }}
                      >
                        {earnedCaption}
                      </Text>
                    </View>
                  ) : isTodaysBuild ? (
                    <View
                      style={{
                        paddingHorizontal: 9,
                        paddingVertical: 4,
                        borderRadius: 999,
                        backgroundColor: todayPillBg,
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: MONO_FONT,
                          fontWeight: '800',
                          fontSize: 10.5,
                          color: todayPillFg,
                        }}
                      >
                        Today’s Build
                      </Text>
                    </View>
                  ) : (
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '700',
                        fontSize: 10.5,
                        color: palette.inkMuted,
                      }}
                    >
                      Day {day} · Monthly
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* ================================================================= */}
      {/* TAB 2: FESTIVALS (22 ANNUAL DISCOVERIES)                          */}
      {/* ================================================================= */}
      {vaultTab === 'festivals' ? (
        <View style={{ gap: 16 }}>
          {/* Calm Top Anticipation Banner */}
          {upcomingFestivals.length > 0 ? (
            <TactileCard
              variant="raised"
              style={{
                padding: isNarrow ? 16 : 20,
                gap: 12,
                backgroundColor: palette.surfaceWarm,
              }}
            >
              <View>
                <KickerLabel color={palette.coral}>UPCOMING ON THE WORLD CALENDAR</KickerLabel>
                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 19,
                    color: palette.ink,
                    marginTop: 2,
                  }}
                >
                  Next Annual Festivals
                </Text>
                <Text
                  style={{
                    fontFamily: SERIF_FONT,
                    fontStyle: 'italic',
                    fontSize: 13.5,
                    color: palette.inkSoft,
                    marginTop: 2,
                  }}
                >
                  Seasonal monuments return each year — collect multi-year commemoration seals at
                  your own pace.
                </Text>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {upcomingFestivals.map((upcoming) => {
                  const festMeta = MONUMENTS_BY_ID[upcoming.festivalId];
                  if (!festMeta) return null;
                  const occasion = festMeta.occasionName ?? festMeta.name;
                  const whenLabel =
                    upcoming.daysUntil === 1 ? 'Tomorrow' : `in ${upcoming.daysUntil}d`;
                  return (
                    <Pressable
                      key={`${upcoming.festivalId}-${upcoming.startDate}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Upcoming festival ${occasion} on ${formatMonthDay(upcoming.startDate)}, ${whenLabel}. Open preview.`}
                      onPress={() => openMonument(festMeta.id)}
                      style={[
                        {
                          minHeight: 44,
                          paddingHorizontal: 13,
                          paddingVertical: 8,
                          borderRadius: 14,
                          backgroundColor: palette.surfaceRaised,
                          borderWidth: 1,
                          borderColor: palette.borderStrong,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 8,
                          flexGrow: isNarrow ? 1 : 0,
                        },
                        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                      ]}
                    >
                      <Ionicons name="sparkles-outline" size={14} color={palette.coral} />
                      <View>
                        <Text
                          style={{
                            fontFamily: SANS_FONT,
                            fontWeight: '800',
                            fontSize: 12.5,
                            color: palette.ink,
                          }}
                        >
                          {occasion}
                        </Text>
                        <Text
                          style={{
                            fontFamily: MONO_FONT,
                            fontWeight: '700',
                            fontSize: 10.5,
                            color: palette.inkMuted,
                          }}
                        >
                          {formatMonthDay(upcoming.startDate)} · {whenLabel}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </TactileCard>
          ) : null}

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <View>
              <KickerLabel color={palette.coral}>ANNUAL COMMEMORATIONS</KickerLabel>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 22,
                  color: palette.ink,
                  marginTop: 2,
                }}
              >
                World Festival Pavilion
              </Text>
            </View>
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 13,
                color: palette.inkSoft,
              }}
            >
              {festivalEarnedCount}/22 collected
            </Text>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: gridGap }}>
            {data.almanacCollection.festivalEntries.map((entry) => {
              const m = entry.monument;
              const occasion = m.occasionName ?? m.name;
              const latestYear =
                entry.earnedYears.length > 0
                  ? entry.earnedYears[entry.earnedYears.length - 1]
                  : null;
              const isActiveToday = m.festivalId ? activeFestivalIdSet.has(m.festivalId) : false;
              const nextDate = m.festivalId ? nextFestivalDateById[m.festivalId] : null;
              const hasFullRadiance = entry.unlocked && entry.bestEmbellishmentTier >= 4;

              const a11yLabel = `${occasion}: ${m.name}, ${m.regionTag}. ${
                entry.unlocked
                  ? `Collected in ${entry.earnedYears.join(', ')}`
                  : isActiveToday
                    ? 'Active today'
                    : `Returns ${formatMonthDay(nextDate)}`
              }. Open 3D inspector.`;

              return (
                <Pressable
                  key={m.id}
                  accessibilityRole="button"
                  accessibilityLabel={a11yLabel}
                  onPress={() => openMonument(m.id)}
                  style={[
                    {
                      width: cardWidthPct,
                      minHeight: 44,
                      borderRadius: 20,
                      padding: isNarrow ? 12 : 14,
                      backgroundColor: palette.surfaceRaised,
                      borderWidth: isActiveToday ? 2 : 1.5,
                      borderColor: isActiveToday
                        ? palette.coral
                        : entry.unlocked
                          ? palette.borderStrong
                          : palette.border,
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  {/* Occasion Header */}
                  <View
                    style={{
                      width: '100%',
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 4,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        flex: 1,
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 10.5,
                        color: isActiveToday ? todayPillFg : palette.inkMuted,
                      }}
                    >
                      {occasion}
                    </Text>
                    {hasFullRadiance ? (
                      <View
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 99,
                          backgroundColor: '#E09F24',
                        }}
                      />
                    ) : null}
                  </View>

                  <MonumentMedallion
                    monument={m}
                    size={74}
                    locked={!entry.unlocked}
                    festivalYearBadge={latestYear ? String(latestYear) : undefined}
                    embellishmentTier={entry.bestEmbellishmentTier}
                  />

                  <View style={{ alignItems: 'center', gap: 2, width: '100%' }}>
                    <Text
                      numberOfLines={2}
                      style={{
                        fontFamily: DISPLAY_FONT,
                        fontWeight: '800',
                        fontSize: isNarrow ? 13 : 14,
                        lineHeight: isNarrow ? 17 : 18,
                        color: palette.ink,
                        textAlign: 'center',
                      }}
                    >
                      {m.name}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: SANS_FONT,
                        fontSize: 11.5,
                        color: palette.inkMuted,
                        textAlign: 'center',
                      }}
                    >
                      {m.regionTag}
                    </Text>
                  </View>

                  {/* Multi-Year Commemoration Year Seals or Calm Blueprint Date */}
                  {entry.unlocked && entry.earnedYears.length > 0 ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        justifyContent: 'center',
                        gap: 4,
                      }}
                    >
                      {entry.earnedYears.map((yr) => (
                        <View
                          key={yr}
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderRadius: 999,
                            backgroundColor: '#145E3B',
                            borderWidth: 1,
                            borderColor: '#D8A842',
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: MONO_FONT,
                              fontWeight: '800',
                              fontSize: 10,
                              color: '#FFF5D6',
                            }}
                          >
                            {yr}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : isActiveToday ? (
                    <View
                      style={{
                        paddingHorizontal: 9,
                        paddingVertical: 4,
                        borderRadius: 999,
                        backgroundColor: todayPillBg,
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: MONO_FONT,
                          fontWeight: '800',
                          fontSize: 10.5,
                          color: todayPillFg,
                        }}
                      >
                        Active Today
                      </Text>
                    </View>
                  ) : (
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '700',
                        fontSize: 10.5,
                        color: palette.inkMuted,
                      }}
                    >
                      Returns {formatMonthDay(nextDate)}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* ================================================================= */}
      {/* TAB 3: CONSERVATORY (24 BOTANICAL SPECIES HERBARIUM)              */}
      {/* ================================================================= */}
      {vaultTab === 'conservatory' ? (
        <View style={{ gap: 16 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <View style={{ flex: 1, minWidth: 200 }}>
              <KickerLabel color={palette.isDark ? '#8EF0BD' : palette.green}>
                BOTANICAL HERBARIUM · TASKS COLLECTION
              </KickerLabel>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 22,
                  color: palette.ink,
                  marginTop: 2,
                }}
              >
                Living Conservatory
              </Text>
              <Text
                style={{
                  fontFamily: SERIF_FONT,
                  fontStyle: 'italic',
                  fontSize: 13.5,
                  color: palette.inkSoft,
                  marginTop: 2,
                }}
              >
                Every 20 completed tasks mature a new species — zero duplicates across your first 24
                discoveries.
              </Text>
            </View>

            {/* Cycle / Cultivar Summary Badge */}
            <View
              style={{
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 999,
                backgroundColor: unlockedPillBg,
                borderWidth: 1,
                borderColor: palette.isDark ? 'rgba(56, 196, 126, 0.35)' : 'rgba(21, 92, 56, 0.22)',
              }}
            >
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 11.5,
                  color: unlockedPillFg,
                }}
              >
                {totalMatureCount} grown · {uniqueDiscoveredCount}/24 species
                {activePlant.cycle > 1
                  ? ` · ${CULTIVAR_META[activePlant.cultivarTier].badgeLabel}`
                  : ''}
              </Text>
            </View>
          </View>

          {/* Clean Wing Filter Chips */}
          <View
            accessibilityRole="tablist"
            accessibilityLabel="Filter botanical species by conservatory wing"
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}
          >
            {WING_FILTERS.map((chip) => {
              const active = wingFilter === chip.id;
              return (
                <Pressable
                  key={chip.id}
                  accessibilityRole="tab"
                  accessibilityLabel={`Filter conservatory: ${chip.label}`}
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    playSound('tick');
                    setWingFilter(chip.id);
                  }}
                  style={[
                    {
                      minHeight: 44,
                      paddingHorizontal: 14,
                      paddingVertical: 9,
                      borderRadius: 999,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: active ? activeWingBg : palette.surfaceRaised,
                      borderWidth: 1.5,
                      borderColor: active ? activeWingBorder : palette.borderStrong,
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: '800',
                      fontSize: 12.5,
                      color: active ? '#FFFFFF' : palette.ink,
                    }}
                  >
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* 24-Species Herbarium Grid */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: gridGap }}>
            {filteredSpecies.map((sp) => {
              const specimens = specimensBySpecies[sp.id] ?? [];
              const grownCount = specimens.length;
              const isDiscovered = grownCount > 0;
              const isGrowingNow = activePlant.speciesId === sp.id;
              const orderIndex = DISCOVERY_ORDER_BY_ID[sp.id];

              let highestTier: CultivarTier = 'classic';
              for (const rec of specimens) {
                if (CULTIVAR_RANK[rec.cultivarTier] > CULTIVAR_RANK[highestTier]) {
                  highestTier = rec.cultivarTier;
                }
              }

              const showHeritageBadge = isDiscovered && highestTier !== 'classic';
              const heritageStyle = getCultivarPillStyle(highestTier, palette.isDark);

              if (!isDiscovered && !isGrowingNow) {
                return (
                  <View
                    key={sp.id}
                    accessible
                    accessibilityLabel={`Undiscovered botanical specimen, guaranteed discovery number ${orderIndex}, ${WING_LABELS[sp.wing]} wing`}
                    style={{
                      width: cardWidthPct,
                      borderRadius: 20,
                      padding: isNarrow ? 12 : 14,
                      backgroundColor: palette.surfaceSubtle,
                      borderWidth: 1,
                      borderColor: palette.border,
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <View
                      style={{
                        width: '100%',
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: MONO_FONT,
                          fontWeight: '700',
                          fontSize: 10,
                          color: palette.inkMuted,
                        }}
                      >
                        #{orderIndex}
                      </Text>
                      <Text
                        style={{
                          fontFamily: SANS_FONT,
                          fontWeight: '600',
                          fontSize: 10.5,
                          color: palette.inkMuted,
                        }}
                      >
                        {WING_LABELS[sp.wing]}
                      </Text>
                    </View>

                    <FrostedBotanicalSilhouette isDark={palette.isDark} size={76} />

                    <View style={{ alignItems: 'center', gap: 3 }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: DISPLAY_FONT,
                          fontWeight: '700',
                          fontSize: isNarrow ? 12.5 : 13.5,
                          color: palette.inkSoft,
                          textAlign: 'center',
                        }}
                      >
                        Undiscovered
                      </Text>
                      <Text
                        numberOfLines={2}
                        style={{
                          fontFamily: MONO_FONT,
                          fontWeight: '700',
                          fontSize: 10,
                          color: palette.inkMuted,
                          textAlign: 'center',
                        }}
                      >
                        Guaranteed discovery #{orderIndex}
                      </Text>
                    </View>
                  </View>
                );
              }

              const cardA11yLabel = isDiscovered
                ? `${sp.name} (${sp.latinName}). Grown ${grownCount} ${grownCount === 1 ? 'time' : 'times'}${showHeritageBadge ? `, ${CULTIVAR_META[highestTier].badgeLabel} cultivar` : ''}. Open specimen details.`
                : `${sp.name} (${sp.latinName}). Growing now, step ${activePlant.growthStep} of ${TASKS_PER_PLANT}. Open specimen details.`;

              return (
                <Pressable
                  key={sp.id}
                  accessibilityRole="button"
                  accessibilityLabel={cardA11yLabel}
                  onPress={() => openSpecies(sp.id)}
                  style={[
                    {
                      width: cardWidthPct,
                      minHeight: 44,
                      borderRadius: 20,
                      padding: isNarrow ? 12 : 14,
                      backgroundColor: palette.surfaceRaised,
                      borderWidth: isGrowingNow ? 2 : 1.5,
                      borderColor: isGrowingNow ? palette.green : palette.borderStrong,
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  {/* Top meta row */}
                  <View
                    style={{
                      width: '100%',
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 4,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 10,
                        color: palette.inkMuted,
                      }}
                    >
                      #{orderIndex}
                    </Text>

                    {showHeritageBadge ? (
                      <View
                        style={{
                          paddingHorizontal: 7,
                          paddingVertical: 2,
                          borderRadius: 999,
                          backgroundColor: heritageStyle.bg,
                          borderWidth: 1,
                          borderColor: heritageStyle.border,
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: MONO_FONT,
                            fontWeight: '800',
                            fontSize: 9.5,
                            color: heritageStyle.fg,
                          }}
                        >
                          {CULTIVAR_META[highestTier].badgeLabel}
                        </Text>
                      </View>
                    ) : (
                      <Text
                        style={{
                          fontFamily: SANS_FONT,
                          fontWeight: '600',
                          fontSize: 10.5,
                          color: palette.inkMuted,
                        }}
                      >
                        {WING_LABELS[sp.wing]}
                      </Text>
                    )}
                  </View>

                  <LowPolyPlantSpecimen
                    species={sp}
                    growthStep={isDiscovered ? TASKS_PER_PLANT : activePlant.growthStep}
                    cultivarTier={isDiscovered ? highestTier : activePlant.cultivarTier}
                    size={76}
                    instant
                    reduceMotion={reduceMotion}
                  />

                  <View style={{ alignItems: 'center', gap: 2, width: '100%' }}>
                    <Text
                      numberOfLines={2}
                      style={{
                        fontFamily: DISPLAY_FONT,
                        fontWeight: '800',
                        fontSize: isNarrow ? 13 : 14,
                        lineHeight: isNarrow ? 17 : 18,
                        color: palette.ink,
                        textAlign: 'center',
                      }}
                    >
                      {sp.name}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: SERIF_FONT,
                        fontStyle: 'italic',
                        fontSize: 11.5,
                        color: palette.inkMuted,
                        textAlign: 'center',
                      }}
                    >
                      {sp.latinName}
                    </Text>
                  </View>

                  {isDiscovered ? (
                    <View
                      style={{
                        paddingHorizontal: 9,
                        paddingVertical: 4,
                        borderRadius: 999,
                        backgroundColor: unlockedPillBg,
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: MONO_FONT,
                          fontWeight: '800',
                          fontSize: 10.5,
                          color: unlockedPillFg,
                        }}
                      >
                        Grown {grownCount}×{isGrowingNow ? ` · ${activePlant.growthStep}/20` : ''}
                      </Text>
                    </View>
                  ) : (
                    <View
                      style={{
                        paddingHorizontal: 9,
                        paddingVertical: 4,
                        borderRadius: 999,
                        backgroundColor: unlockedPillBg,
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: MONO_FONT,
                          fontWeight: '800',
                          fontSize: 10.5,
                          color: unlockedPillFg,
                        }}
                      >
                        Growing now · {activePlant.growthStep}/20
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* ================================================================= */}
      {/* TAB 4: RHYTHM (28-DAY LIVING RHYTHM MAP + DAILY QUESTS)           */}
      {/* ================================================================= */}
      {vaultTab === 'rhythm' ? (
        <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 20 }}>
          {/* DAILY QUESTS / MILESTONES */}
          <TactileCard variant="raised" style={{ flex: 1.15, padding: 22, gap: 14 }}>
            <View>
              <KickerLabel color={palette.coral}>
                {hasLedgerQuests ? 'DAILY BONUS QUESTS' : 'DAILY MILESTONES'}
              </KickerLabel>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 21,
                  color: palette.ink,
                  marginTop: 2,
                }}
              >
                {hasLedgerQuests ? 'Today’s Bonus Quests' : 'Today’s Daily Milestones'}
              </Text>
            </View>

            <View style={{ gap: 12 }}>
              {dailyQuests.map((q) => {
                const ratio = Math.min(1, q.current / q.target);
                const done = q.current >= q.target;
                return (
                  <View
                    key={q.id}
                    style={{
                      padding: 14,
                      borderRadius: 18,
                      backgroundColor: done ? `${q.color}16` : palette.surfaceSubtle,
                      borderWidth: 1.5,
                      borderColor: done ? `${q.color}48` : 'transparent',
                      gap: 9,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <View
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
                      >
                        <View
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 11,
                            backgroundColor: q.color,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Ionicons name={done ? 'checkmark' : q.icon} size={17} color={q.iconFg} />
                        </View>
                        <Text
                          style={{
                            flex: 1,
                            fontFamily: DISPLAY_FONT,
                            fontWeight: '800',
                            fontSize: 15,
                            color: palette.ink,
                          }}
                        >
                          {q.title}
                        </Text>
                      </View>
                      {q.xp != null ? (
                        <Text
                          style={{
                            fontFamily: MONO_FONT,
                            fontWeight: '800',
                            fontSize: 12,
                            color: q.textColor,
                          }}
                        >
                          +{q.xp} XP
                        </Text>
                      ) : null}
                    </View>
                    <GlossyProgressBar ratio={ratio} color={q.color} height={10} />
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '700',
                        fontSize: 11,
                        color: palette.inkMuted,
                      }}
                    >
                      {q.current} / {q.target} • {q.statusLabel}
                    </Text>
                  </View>
                );
              })}
            </View>
          </TactileCard>

          {/* 28-DAY LIVING RHYTHM MAP */}
          <TactileCard variant="raised" style={{ flex: 1, padding: 22, gap: 14 }}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <View>
                <KickerLabel color={palette.isDark ? '#8EF0BD' : palette.green}>
                  28-DAY CONSISTENCY
                </KickerLabel>
                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 21,
                    color: palette.ink,
                    marginTop: 2,
                  }}
                >
                  Living Rhythm Map
                </Text>
              </View>
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 14,
                  color: palette.isDark ? '#8EF0BD' : palette.greenDeep,
                }}
              >
                {activeDays28}/28 days
              </Text>
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {data.mosaic28.map((cell) => {
                const isToday = cell.dateKey === data.todayKey;
                const bg =
                  cell.intensity === 0
                    ? palette.surfaceSubtle
                    : cell.intensity === 1
                      ? `${palette.green}45`
                      : cell.intensity === 2
                        ? `${palette.green}80`
                        : cell.intensity === 3
                          ? palette.green
                          : palette.coral;

                const cellTextColor =
                  cell.intensity >= 3 ? (palette.isDark ? '#101423' : '#FFFFFF') : palette.ink;

                return (
                  <View
                    key={cell.dateKey}
                    style={{
                      width: '12.4%',
                      aspectRatio: 1,
                      borderRadius: 10,
                      backgroundColor: bg,
                      borderWidth: isToday ? 2.5 : 0,
                      borderColor: isToday ? palette.ink : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '700',
                        fontSize: 10,
                        color: cellTextColor,
                      }}
                    >
                      {cell.dateKey.slice(-2)}
                    </Text>
                  </View>
                );
              })}
            </View>

            <Text
              style={{
                fontFamily: SERIF_FONT,
                fontStyle: 'italic',
                fontSize: 13,
                color: palette.inkMuted,
              }}
            >
              Brighter emerald & coral tiles celebrate high-momentum days across habits, tasks,
              focus, workouts, and nutrition.
            </Text>
          </TactileCard>
        </View>
      ) : null}

      {/* SINGLE ON-DEMAND 3D MONUMENT INSPECTOR MODAL */}
      <MonumentInspectorModal
        visible={inspectedMonumentId !== null}
        monumentId={inspectedMonumentId}
        collectionEntry={inspectedMonumentEntry}
        liveStage={isInspectingLiveUnsealedToday ? data.almanacToday.structuralStage : undefined}
        liveEmbellishment={
          isInspectingLiveUnsealedToday ? data.almanacToday.embellishmentTier : undefined
        }
        isDarkTheme={palette.isDark}
        onClose={() => setInspectedMonumentId(null)}
      />

      {/* ON-DEMAND BOTANICAL SPECIMEN DETAIL MODAL */}
      {inspectedSpeciesMeta ? (
        <BotanicalSpecimenModal
          key={inspectedSpeciesMeta.id}
          species={inspectedSpeciesMeta}
          specimens={specimensBySpecies[inspectedSpeciesMeta.id] ?? []}
          activePlant={activePlant}
          isActiveSpecies={activePlant.speciesId === inspectedSpeciesMeta.id}
          onClose={() => setInspectedSpeciesId(null)}
        />
      ) : null}
    </View>
  );
}
