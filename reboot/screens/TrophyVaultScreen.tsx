import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useGamification } from '@/features/gamification/gamificationContext';
import { MonumentInspectorModal } from '@/reboot/components/monument3d/MonumentInspectorModal';
import { BotanicalSpecimenModal } from '@/reboot/components/passport/BotanicalSpecimenModal';
import { CollectionTabs, type CollectionTab } from '@/reboot/components/passport/CollectionCards';
import { ConservatoryCollection } from '@/reboot/components/passport/ConservatoryCollection';
import {
  AlmanacCollection,
  FestivalCollection,
} from '@/reboot/components/passport/MonumentCollections';
import { PassportSummary } from '@/reboot/components/passport/PassportSummary';
import { RhythmHistory } from '@/reboot/components/passport/RhythmHistory';
import type { MonumentId } from '@/reboot/progression/almanacCatalog';
import { PLANT_SPECIES_BY_ID, type PlantSpeciesId } from '@/reboot/progression/botanicalCatalog';
import { TOTAL_SPECIES_COUNT } from '@/reboot/progression/taskConservatory';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useRebootData } from '@/reboot/store/useRebootData';
import { STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';

type PassportTab = 'almanac' | 'festivals' | 'conservatory' | 'rhythm';

/** Passport: one progress summary, then the collections and activity history. */
export function TrophyVaultScreen() {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const { snapshot } = useGamification();
  const { playSound } = useRebootFX();
  const [tab, setTab] = useState<PassportTab>('almanac');
  const [monumentId, setMonumentId] = useState<MonumentId | null>(null);
  const [speciesId, setSpeciesId] = useState<PlantSpeciesId | null>(null);

  const { almanacCollection, almanacToday, taskConservatory } = data;
  const calendarTotal = almanacCollection.calendarEntries.length;
  const festivalTotal = almanacCollection.festivalEntries.length;
  const activeDays = data.mosaic28.filter((day) => day.intensity > 0).length;
  const bestStreak = Math.max(snapshot?.streak.longest ?? 0, data.streakDays);

  const tabs: CollectionTab<PassportTab>[] = [
    {
      id: 'almanac',
      label: 'Almanac',
      a11y: `Almanac, ${almanacCollection.calendarEarnedCount} of ${calendarTotal} calendar monuments built`,
      icon: 'business',
      count: almanacCollection.calendarEarnedCount,
      total: calendarTotal,
      unit: 'built',
    },
    {
      id: 'festivals',
      label: 'Festivals',
      a11y: `Festivals, ${almanacCollection.festivalEarnedCount} of ${festivalTotal} festival monuments collected`,
      icon: 'sparkles',
      count: almanacCollection.festivalEarnedCount,
      total: festivalTotal,
      unit: 'collected',
    },
    {
      id: 'conservatory',
      label: 'Conservatory',
      a11y: `Conservatory, ${taskConservatory.uniqueDiscoveredCount} of ${TOTAL_SPECIES_COUNT} plant species grown`,
      icon: 'leaf',
      count: taskConservatory.uniqueDiscoveredCount,
      total: TOTAL_SPECIES_COUNT,
      unit: 'species',
    },
    {
      id: 'rhythm',
      label: 'Rhythm',
      a11y: `Rhythm, active on ${activeDays} of the last ${data.mosaic28.length} days`,
      icon: 'pulse',
      count: activeDays,
      total: data.mosaic28.length,
      unit: 'days',
    },
  ];

  const openMonument = (id: MonumentId) => {
    playSound('tap');
    setMonumentId(id);
  };
  const openSpecies = (id: PlantSpeciesId) => {
    playSound('tap');
    setSpeciesId(id);
  };

  const entry = monumentId ? (almanacCollection.byMonumentId[monumentId] ?? null) : null;
  const inspectingLive = monumentId === almanacToday.activeMonument.id && !entry?.unlocked;

  return (
    <View style={{ gap: 16 }}>
      <Text accessibilityRole="header" style={{ ...STUDIO_TYPE.title, color: palette.ink }}>
        Passport
      </Text>
      <PassportSummary bestStreak={bestStreak} rewardsLoaded={snapshot !== null} />
      <CollectionTabs tabs={tabs} active={tab} onSelect={setTab} />

      {tab === 'almanac' ? <AlmanacCollection onOpen={openMonument} /> : null}
      {tab === 'festivals' ? <FestivalCollection onOpen={openMonument} /> : null}
      {tab === 'conservatory' ? <ConservatoryCollection onOpen={openSpecies} /> : null}
      {tab === 'rhythm' ? <RhythmHistory snapshot={snapshot} /> : null}

      <MonumentInspectorModal
        visible={monumentId !== null}
        monumentId={monumentId}
        collectionEntry={entry}
        liveStage={inspectingLive ? almanacToday.structuralStage : undefined}
        liveEmbellishment={inspectingLive ? almanacToday.embellishmentTier : undefined}
        isDarkTheme={palette.isDark}
        onClose={() => setMonumentId(null)}
      />
      {speciesId ? (
        <BotanicalSpecimenModal
          key={speciesId}
          species={PLANT_SPECIES_BY_ID[speciesId]}
          specimens={taskConservatory.matureSpecimens.filter((s) => s.speciesId === speciesId)}
          activePlant={taskConservatory.activePlant}
          isActiveSpecies={taskConservatory.activePlant.speciesId === speciesId}
          onClose={() => setSpeciesId(null)}
        />
      ) : null}
    </View>
  );
}
