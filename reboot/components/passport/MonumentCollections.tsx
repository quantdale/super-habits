import React, { useMemo } from 'react';
import { View } from 'react-native';
import { MonumentMedallion } from '@/reboot/components/monument3d/MonumentMedallion';
import { MONUMENTS_BY_ID, type MonumentId } from '@/reboot/progression/almanacCatalog';
import {
  COLLECTIBLE_THRESHOLD,
  MAX_STRUCTURAL_STAGES,
  type AlmanacCollectionEntry,
} from '@/reboot/progression/almanacEngine';
import { getUpcomingFestivals } from '@/reboot/progression/festivalCalendar';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useWorldTheme } from '@/reboot/theme';
import {
  CollectionCard,
  CollectionGrid,
  CollectionHeading,
  CurrentCard,
  type CollectionState,
} from './CollectionCards';
import { formatMonthDay, nextFestivalDates } from './passportModel';

type OpenMonument = (id: MonumentId) => void;

const STAGES_TO_COLLECT = Math.ceil(COLLECTIBLE_THRESHOLD * MAX_STRUCTURAL_STAGES);

function stateOf(entry: AlmanacCollectionEntry, building: boolean): CollectionState {
  if (entry.unlocked) return entry.bestEmbellishmentTier >= 4 ? 'radiant' : 'earned';
  return building ? 'building' : 'locked';
}

/** Today's build, leading whichever collection it belongs to. */
function TodaysMonument({ onOpen }: { onOpen: OpenMonument }) {
  const { palette } = useWorldTheme();
  const { almanacToday: today, almanacCollection } = useRebootData();
  const monument = today.activeMonument;
  const stage = today.structuralStage;
  const status = today.isCollectedToday
    ? 'Collected today'
    : today.scheduledCount === 0
      ? 'No habits scheduled today'
      : `Stage ${stage} of ${MAX_STRUCTURAL_STAGES}, collected at ${STAGES_TO_COLLECT}`;
  const earned = almanacCollection.byMonumentId[monument.id]?.unlocked ?? false;
  return (
    <CurrentCard
      label={`Today's monument, ${monument.name}. ${status}. Open 3D inspector.`}
      overline="Today’s monument"
      name={monument.name}
      status={status}
      progress={stage / MAX_STRUCTURAL_STAGES}
      color={palette.green}
      onPress={() => onOpen(monument.id)}
      art={
        <MonumentMedallion
          monument={monument}
          size={76}
          locked={!earned && stage === 0}
          structuralStage={stage}
          embellishmentTier={today.embellishmentTier}
        />
      }
    />
  );
}

export function AlmanacCollection({ onOpen }: { onOpen: OpenMonument }) {
  const { almanacCollection, almanacToday } = useRebootData();
  return (
    <View style={{ gap: 14 }}>
      {almanacToday.activeMonument.festivalId ? null : <TodaysMonument onOpen={onOpen} />}
      <CollectionHeading
        title="Calendar Monuments"
        note="One for each day of the month, back every month"
      />
      <CollectionGrid>
        {almanacCollection.calendarEntries.map((entry) => {
          const { monument } = entry;
          const day = monument.dayOfMonth ?? 1;
          const building = almanacToday.calendarMonument.id === monument.id;
          const state = stateOf(entry, building);
          const caption = entry.unlocked
            ? entry.timesEarned > 1
              ? `Built ${entry.timesEarned} times`
              : `Built ${formatMonthDay(entry.firstEarnedDate)}`
            : building
              ? 'Today'
              : undefined;
          const status = entry.unlocked
            ? `${caption}${state === 'radiant' ? ', full radiance' : ''}`
            : building
              ? "Not built yet, today's monument"
              : `Not built yet, returns on day ${day}`;
          return (
            <CollectionCard
              key={monument.id}
              label={`Day ${day}: ${monument.name}, ${monument.regionTag}. ${status}. Open 3D inspector.`}
              mark={`Day ${day}`}
              state={state}
              name={monument.name}
              detail={monument.regionTag}
              caption={caption}
              highlighted={building}
              onPress={() => onOpen(monument.id)}
              art={
                <MonumentMedallion
                  monument={monument}
                  size={70}
                  locked={!entry.unlocked}
                  embellishmentTier={entry.bestEmbellishmentTier}
                />
              }
            />
          );
        })}
      </CollectionGrid>
    </View>
  );
}

export function FestivalCollection({ onOpen }: { onOpen: OpenMonument }) {
  const { palette } = useWorldTheme();
  const { almanacCollection, almanacToday, todayKey } = useRebootData();
  const nextDates = useMemo(() => nextFestivalDates(todayKey), [todayKey]);
  const upcoming = useMemo(() => getUpcomingFestivals(todayKey, 3), [todayKey]);
  const activeIds = new Set<string>(almanacToday.activeFestivals.map((match) => match.festivalId));

  return (
    <View style={{ gap: 14 }}>
      {almanacToday.activeMonument.festivalId ? <TodaysMonument onOpen={onOpen} /> : null}
      <View style={{ gap: 8 }}>
        <CollectionHeading title="Coming up" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {upcoming.map((festival) => {
            const monument = MONUMENTS_BY_ID[festival.festivalId];
            if (!monument) return null;
            const occasion = monument.occasionName ?? monument.name;
            const when = festival.daysUntil === 1 ? 'tomorrow' : `in ${festival.daysUntil} days`;
            const status = `${formatMonthDay(festival.startDate)}, ${when}`;
            return (
              <View key={festival.festivalId} style={{ flexGrow: 1, flexBasis: 270 }}>
                <CurrentCard
                  label={`Upcoming festival ${occasion}, ${status}. Open preview.`}
                  overline={status}
                  name={occasion}
                  status={monument.name}
                  color={palette.coral}
                  onPress={() => onOpen(monument.id)}
                  art={
                    <MonumentMedallion
                      monument={monument}
                      size={56}
                      locked={!almanacCollection.byMonumentId[monument.id]?.unlocked}
                    />
                  }
                />
              </View>
            );
          })}
        </View>
      </View>
      <CollectionHeading
        title="World Festival Pavilion"
        note="Each festival adds a seal per year"
      />
      <CollectionGrid>
        {almanacCollection.festivalEntries.map((entry) => {
          const { monument } = entry;
          const occasion = monument.occasionName ?? monument.name;
          const active = monument.festivalId ? activeIds.has(monument.festivalId) : false;
          const returns = formatMonthDay(monument.festivalId && nextDates[monument.festivalId]);
          const state = stateOf(entry, active);
          const caption = entry.unlocked
            ? entry.earnedYears.join(', ')
            : active
              ? 'On today'
              : undefined;
          return (
            <CollectionCard
              key={monument.id}
              label={`${occasion}: ${monument.name}, ${monument.regionTag}. ${
                entry.unlocked
                  ? `Collected in ${caption}${state === 'radiant' ? ', full radiance' : ''}`
                  : active
                    ? 'Not collected yet, on today'
                    : `Not collected yet, returns ${returns}`
              }. Open 3D inspector.`}
              mark={entry.unlocked ? 'Sealed' : active ? 'Today' : returns}
              state={state}
              name={occasion}
              detail={monument.name}
              caption={caption}
              highlighted={active}
              onPress={() => onOpen(monument.id)}
              art={
                <MonumentMedallion
                  monument={monument}
                  size={70}
                  locked={!entry.unlocked}
                  embellishmentTier={entry.bestEmbellishmentTier}
                />
              }
            />
          );
        })}
      </CollectionGrid>
    </View>
  );
}
