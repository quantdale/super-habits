import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { LowPolyPlantSpecimen } from '@/reboot/components/botanical/LowPolyPlantSpecimen';
import { V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import {
  CULTIVAR_META,
  type CultivarTier,
  type PlantSpeciesMeta,
} from '@/reboot/progression/botanicalCatalog';
import {
  TASKS_PER_PLANT,
  type ActivePlantProgress,
  type CompletedSpecimenRecord,
} from '@/reboot/progression/taskConservatory';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import {
  CULTIVAR_ORDER,
  DISCOVERY_ORDER_BY_ID,
  WING_LABELS,
  formatIsoDate,
  getCultivarPillStyle,
} from './passportModel';

export function BotanicalSpecimenModal({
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
    <V2ModalDialog
      visible
      title={`${species.name} details`}
      onClose={onClose}
      backdropStyle={{
        justifyContent: isWide ? 'center' : 'flex-end',
        padding: isWide ? 24 : 0,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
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
                fontSize: 12,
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
                  fontSize: 12,
                  color: palette.inkMuted,
                }}
              >
                Cultivar and growing record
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
                        fontSize: 12,
                        color: palette.inkMuted,
                      }}
                    >
                      Grown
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
                      {formatIsoDate(featuredRecord.startedAt)} →{' '}
                      {formatIsoDate(featuredRecord.maturedAt)}
                    </Text>
                  </View>
                  <View>
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '700',
                        fontSize: 12,
                        color: palette.inkMuted,
                      }}
                    >
                      Plant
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
                  fontSize: 12,
                  color: palette.inkMuted,
                }}
              >
                Grown by your tasks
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
                  Finish a task to start growing it.
                </Text>
              )}
            </View>
          </View>
        </ScrollView>
      </View>
    </V2ModalDialog>
  );
}
