import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { FilterChip, ProgressBar, TactileCard } from '@/reboot/components/TactileKit';
import { LowPolyPlantSpecimen } from '@/reboot/components/botanical/LowPolyPlantSpecimen';
import { V2DialogHeader, V2ModalDialog } from '@/reboot/components/V2ModalDialog';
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
import { STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { CollectionHeading } from './CollectionCards';
import {
  CULTIVAR_ORDER,
  DISCOVERY_ORDER_BY_ID,
  WING_LABELS,
  formatIsoDate,
  highestCultivar,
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
  const { reduceMotion } = useRebootFX();
  const isDiscovered = specimens.length > 0;
  const earnedTiers = useMemo(
    () => CULTIVAR_ORDER.filter((tier) => specimens.some((s) => s.cultivarTier === tier)),
    [specimens],
  );
  const [selectedTier, setSelectedTier] = useState<CultivarTier>();
  const tier =
    selectedTier ?? (isDiscovered ? highestCultivar(specimens) : activePlant.cultivarTier);
  const cultivar = CULTIVAR_META[tier];

  const record = specimens.findLast((s) => s.cultivarTier === tier) ?? null;
  const tasks = record
    ? record.nourishingTaskTitles
    : isActiveSpecies
      ? activePlant.recentNourishingTasks
      : [];
  const growthStep = isDiscovered ? TASKS_PER_PLANT : activePlant.growthStep;

  const label = { ...STUDIO_TYPE.label, color: palette.inkSoft };
  const fact = (name: string, value: string) => (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        columnGap: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderColor: palette.border,
      }}
    >
      <Text style={{ ...STUDIO_TYPE.body, color: palette.inkSoft }}>{name}</Text>
      <Text style={{ ...STUDIO_TYPE.name, color: palette.ink }}>{value}</Text>
    </View>
  );

  return (
    <V2ModalDialog
      visible
      title={`${species.name} details`}
      maxWidth={560}
      onClose={onClose}
      header={
        <V2DialogHeader
          title={species.name}
          subtitle={species.latinName}
          closeLabel={`Close ${species.name} details`}
          onClose={onClose}
        />
      }
    >
      <View style={{ gap: 20 }}>
        <TactileCard
          tintBg={palette.plant}
          style={{ borderRadius: 28, alignItems: 'center', padding: 20, gap: 12 }}
        >
          <LowPolyPlantSpecimen
            species={species}
            growthStep={growthStep}
            cultivarTier={tier}
            size={196}
            instant
            reduceMotion={reduceMotion}
            accessibilityLabel={`${species.name} (${cultivar.name}), growth step ${growthStep} of ${TASKS_PER_PLANT}`}
          />
          {isDiscovered ? (
            <Text style={{ ...STUDIO_TYPE.name, color: palette.plantInk }}>
              Grown {specimens.length} {specimens.length === 1 ? 'time' : 'times'}
            </Text>
          ) : (
            <View style={{ width: '100%', maxWidth: 260, alignItems: 'center', gap: 8 }}>
              <ProgressBar
                ratio={activePlant.growthStep / TASKS_PER_PLANT}
                color={palette.plantInk}
                trackColor={palette.isDark ? 'rgba(238,246,238,0.2)' : 'rgba(29,42,28,0.14)'}
              />
              <Text style={{ ...STUDIO_TYPE.name, color: palette.plantInk }}>
                {activePlant.growthStep} of {TASKS_PER_PLANT} tasks
              </Text>
            </View>
          )}
        </TactileCard>

        {earnedTiers.length > 1 ? (
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}
          >
            {earnedTiers.map((id) => (
              <FilterChip
                key={id}
                choice
                label={CULTIVAR_META[id].badgeLabel}
                accessibilityLabel={`View ${CULTIVAR_META[id].name} cultivar`}
                active={id === tier}
                onPress={() => setSelectedTier(id)}
              />
            ))}
          </View>
        ) : null}

        <View style={{ gap: 6 }}>
          <CollectionHeading title={species.tagline} />
          <Text style={{ ...STUDIO_TYPE.body, color: palette.inkSoft }}>
            {species.discoveryNote}
          </Text>
        </View>

        <View>
          {fact('Kind', cultivar.name)}
          {fact('Wing', `${WING_LABELS[species.wing]}, plant ${DISCOVERY_ORDER_BY_ID[species.id]}`)}
          {record
            ? fact(
                'Grown',
                `${formatIsoDate(record.startedAt)} to ${formatIsoDate(record.maturedAt)}`,
              )
            : fact('Growing now', activePlant.stageTitle)}
          {isDiscovered && isActiveSpecies
            ? fact('Growing again', `${activePlant.growthStep} of ${TASKS_PER_PLANT} tasks`)
            : null}
          <Text style={{ ...label, fontWeight: '500', paddingTop: 12 }}>
            {record ? cultivar.description : activePlant.stageSubtitle}
          </Text>
        </View>

        <View style={{ gap: 10 }}>
          <CollectionHeading title="Grown by your tasks" />
          {tasks.length > 0 ? (
            tasks.map((title, index) => (
              <View
                key={`${title}-${index}`}
                style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}
              >
                <Ionicons name="checkmark-circle" size={20} color={palette.green} />
                <Text style={{ ...STUDIO_TYPE.body, lineHeight: 21, flex: 1, color: palette.ink }}>
                  {title}
                </Text>
              </View>
            ))
          ) : (
            <Text style={{ ...STUDIO_TYPE.body, color: palette.inkSoft }}>
              Finish a task to start growing it.
            </Text>
          )}
        </View>
      </View>
    </V2ModalDialog>
  );
}
