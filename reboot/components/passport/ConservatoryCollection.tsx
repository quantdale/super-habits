import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';
import { FilterChip } from '@/reboot/components/TactileKit';
import { LowPolyPlantSpecimen } from '@/reboot/components/botanical/LowPolyPlantSpecimen';
import {
  CULTIVAR_META,
  CYCLE_1_DISCOVERY_ORDER,
  PLANT_SPECIES_BY_ID,
  type PlantSpeciesId,
  type PlantWing,
} from '@/reboot/progression/botanicalCatalog';
import { TASKS_PER_PLANT } from '@/reboot/progression/taskConservatory';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useRebootData } from '@/reboot/store/useRebootData';
import { STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { CollectionCard, CollectionGrid, CollectionHeading, CurrentCard } from './CollectionCards';
import {
  DISCOVERY_ORDER_BY_ID,
  WING_LABELS,
  groupSpecimens,
  highestCultivar,
} from './passportModel';

const SPECIES = CYCLE_1_DISCOVERY_ORDER.map((id) => PLANT_SPECIES_BY_ID[id]);
const WINGS = ['all', 'tree', 'flower', 'tropical', 'sculptural'] as const;

function UndiscoveredPlant({ size }: { size: number }) {
  const { palette } = useWorldTheme();
  const dark = palette.isDark;
  const pot = dark ? '#354160' : '#CFD7DF';
  const leaf = dark ? '#425175' : '#C3D0D2';
  const leafShade = dark ? '#323E5C' : '#AABAC0';
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx="50" cy="50" r="44" fill={palette.surfaceSubtle} />
      <Polygon points="35,64 65,64 60,82 40,82" fill={pot} />
      <Polygon points="50,64 65,64 60,82 50,82" fill={dark ? '#28324B' : '#BAC4CE'} />
      <Polygon points="32,59 68,59 66,64 34,64" fill={pot} />
      <Path d="M50,59 L50,36" stroke={leafShade} strokeWidth={3} strokeLinecap="round" />
      <Polygon points="50,48 34,36 42,32 50,41" fill={leaf} />
      <Polygon points="50,44 66,32 58,28 50,37" fill={leafShade} />
      <Polygon points="50,36 43,22 50,18 57,22" fill={leaf} />
    </Svg>
  );
}

export function ConservatoryCollection({ onOpen }: { onOpen: (id: PlantSpeciesId) => void }) {
  const { palette } = useWorldTheme();
  const { reduceMotion } = useRebootFX();
  const { taskConservatory } = useRebootData();
  const { activePlant, matureSpecimens, totalMatureCount } = taskConservatory;
  const [wing, setWing] = useState<'all' | PlantWing>('all');
  const grown = useMemo(() => groupSpecimens(matureSpecimens), [matureSpecimens]);
  const inWing = SPECIES.filter((species) => wing === 'all' || species.wing === wing);
  // The growing plant leads the page, so the grid holds only plants already grown.
  const known = inWing.filter(({ id }) => grown[id]);
  const undiscovered = inWing.filter(({ id }) => !grown[id] && id !== activePlant.speciesId);
  const progress = `${activePlant.growthStep} of ${TASKS_PER_PLANT} tasks`;
  const left = `${activePlant.tasksRemaining} more to finish it`;

  return (
    <View style={{ gap: 14 }}>
      <CurrentCard
        label={`Growing now, ${activePlant.species.name}. ${progress}, ${left}. Open specimen details.`}
        overline="Growing now"
        name={activePlant.species.name}
        status={`${progress}, ${left}`}
        progress={activePlant.growthStep / TASKS_PER_PLANT}
        color={palette.green}
        onPress={() => onOpen(activePlant.speciesId)}
        art={
          <LowPolyPlantSpecimen
            species={activePlant.species}
            growthStep={activePlant.growthStep}
            cultivarTier={activePlant.cultivarTier}
            size={76}
            instant
            reduceMotion={reduceMotion}
          />
        }
      />
      <CollectionHeading
        title="Living Conservatory"
        note={`${totalMatureCount} ${totalMatureCount === 1 ? 'plant' : 'plants'} grown, one for every ${TASKS_PER_PLANT} finished tasks`}
      />
      <View
        accessibilityRole="toolbar"
        accessibilityLabel="Filter plants by wing"
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}
      >
        {WINGS.map((id) => (
          <FilterChip
            key={id}
            label={id === 'all' ? 'All' : WING_LABELS[id]}
            active={wing === id}
            accent={palette.green}
            onPress={() => setWing(id)}
          />
        ))}
      </View>
      {known.length > 0 ? (
        <CollectionGrid>
          {known.map((species) => {
            const specimens = grown[species.id] ?? [];
            const growing = activePlant.speciesId === species.id;
            const tier = highestCultivar(specimens);
            const times = `Grown ${specimens.length} ${specimens.length === 1 ? 'time' : 'times'}`;
            const caption =
              tier === 'classic' ? times : `${times}, ${CULTIVAR_META[tier].badgeLabel}`;
            return (
              <CollectionCard
                key={species.id}
                label={`${species.name} (${species.latinName}). ${caption}${
                  growing ? `, growing again, ${progress}` : ''
                }. Open specimen details.`}
                mark={`#${DISCOVERY_ORDER_BY_ID[species.id]}`}
                state="earned"
                name={species.name}
                detail={species.latinName}
                caption={caption}
                highlighted={growing}
                onPress={() => onOpen(species.id)}
                art={
                  <LowPolyPlantSpecimen
                    species={species}
                    growthStep={TASKS_PER_PLANT}
                    cultivarTier={tier}
                    size={70}
                    instant
                    reduceMotion={reduceMotion}
                  />
                }
              />
            );
          })}
        </CollectionGrid>
      ) : null}
      {undiscovered.length > 0 ? (
        <View
          style={{
            gap: 8,
            padding: 12,
            borderRadius: 18,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: palette.borderStrong,
            backgroundColor: palette.surface,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="lock-closed-outline" size={14} color={palette.inkMuted} />
            <Text style={{ ...STUDIO_TYPE.label, color: palette.inkSoft }}>
              {undiscovered.length} still to discover
            </Text>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {undiscovered.map((species) => {
              const order = DISCOVERY_ORDER_BY_ID[species.id];
              return (
                <View
                  key={species.id}
                  accessible
                  accessibilityRole="text"
                  accessibilityLabel={`Undiscovered plant, number ${order}, ${WING_LABELS[species.wing]} wing`}
                  style={{ width: 48, alignItems: 'center' }}
                >
                  <UndiscoveredPlant size={48} />
                  <Text style={{ ...STUDIO_TYPE.label, fontSize: 12, color: palette.inkMuted }}>
                    #{order}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}
