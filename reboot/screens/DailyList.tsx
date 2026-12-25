import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Todo } from '@/core/db/types';
import {
  STUDIO_LAYOUT,
  STUDIO_RADIUS,
  STUDIO_TYPE,
  bigNumber,
  mixHex,
  useWorldTheme,
} from '@/reboot/theme';
import { useTightText } from '@/core/ui/useTextScale';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useRebootData } from '@/reboot/store/useRebootData';
import { SegmentBar } from '@/reboot/components/TactileKit';
import { MonumentMedallion } from '@/reboot/components/monument3d/MonumentMedallion';
import { MonumentStill } from '@/reboot/components/monument3d/LiveMonument';
import { LowPolyPlantSpecimen } from '@/reboot/components/botanical/LowPolyPlantSpecimen';
import { MAX_EMBELLISHMENT_TIERS, MAX_STRUCTURAL_STAGES } from '@/reboot/progression/almanacEngine';
import type { MonumentMeta } from '@/reboot/progression/almanacCatalog';
import { TASKS_PER_PLANT, type FedPlant } from '@/reboot/progression/taskConservatory';
import { dueLabel } from './dailyChecklist';

/** The plant today's tasks are growing, at its real stage. */
export function GrowingPlant({ size, animateKey }: { size: number; animateKey?: number }) {
  const { activePlant } = useRebootData().taskConservatory;
  const { reduceMotion } = useRebootFX();
  return (
    <LowPolyPlantSpecimen
      species={activePlant.species}
      growthStep={activePlant.growthStep}
      cultivarTier={activePlant.cultivarTier}
      size={size}
      animateKey={animateKey}
      instant={animateKey === undefined}
      reduceMotion={reduceMotion}
    />
  );
}

/** What a day of habits or tasks builds, on Today. Opens the studio that builds it. */
export function GrowthCard({
  kind,
  wide,
  stacked,
  onPress,
}: {
  kind: 'habits' | 'tasks';
  wide: boolean;
  /** One card per row, for large text on a phone. */
  stacked: boolean;
  onPress: () => void;
}) {
  const { palette } = useWorldTheme();
  const { almanacToday, taskConservatory } = useRebootData();
  const habits = kind === 'habits';
  const { activeMonument } = almanacToday;
  const { activePlant } = taskConservatory;
  const name = habits ? activeMonument.name : activePlant.species.name;
  const stage = habits
    ? `Stage ${almanacToday.structuralStage} of ${MAX_STRUCTURAL_STAGES}`
    : `Stage ${activePlant.growthStep} of ${TASKS_PER_PLANT}`;
  const colors = habits
    ? { bg: palette.sky, ink: palette.skyInk, soft: palette.skySoft }
    : { bg: palette.plant, ink: palette.plantInk, soft: palette.plantSoft };
  const art = wide ? (habits ? 210 : 172) : habits ? 152 : 116;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${habits ? 'Habits' : 'Tasks'}. ${name}, ${stage}`}
      onPress={onPress}
      cssInterop={false}
      style={({ pressed }) => [
        {
          flexGrow: 1,
          flexShrink: 1,
          flexBasis: stacked ? '100%' : 0,
          minWidth: 0,
          height: wide ? 180 : 178,
          borderRadius: STUDIO_RADIUS.card,
          overflow: 'hidden',
          padding: wide ? 20 : 16,
          backgroundColor: colors.bg,
          opacity: pressed ? 0.85 : 1,
        },
        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
      ]}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          bottom: habits ? (wide ? -24 : -30) : 0,
          ...(wide ? { right: 20 } : { left: 0, right: 0, alignItems: 'center' }),
        }}
      >
        {habits ? (
          <MonumentStill
            monument={activeMonument}
            structuralStage={almanacToday.structuralStage}
            embellishmentTier={almanacToday.embellishmentTier}
            size={art}
          />
        ) : (
          <GrowingPlant size={art} />
        )}
      </View>
      <View style={wide ? { width: '52%', gap: 3 } : { gap: 3 }}>
        <Text
          numberOfLines={wide ? 3 : 2}
          style={[
            wide ? STUDIO_TYPE.section : { ...STUDIO_TYPE.label, fontWeight: '700' },
            { color: colors.ink },
          ]}
        >
          {name}
        </Text>
        <Text style={[STUDIO_TYPE.label, { fontSize: wide ? 14 : 13, color: colors.soft }]}>
          {stage}
        </Text>
      </View>
    </Pressable>
  );
}

/** The growing plant on Tasks, with its progress; opens the full Conservatory. */
export function PlantCard({
  height,
  panel = false,
  animateKey,
  onPress,
}: {
  height: number;
  /** Beside the list, with the text above the plant. */
  panel?: boolean;
  animateKey?: number;
  onPress: () => void;
}) {
  const { palette } = useWorldTheme();
  const { activePlant, canChooseNextSeed } = useRebootData().taskConservatory;
  const { growthStep, species } = activePlant;
  // Large text takes the full width, with the plant below it as in the side panel.
  const tight = useTightText();
  const stacked = panel || tight;
  const caption = canChooseNextSeed ? 'Choose your next seed' : 'Growing now';
  const small = { ...STUDIO_TYPE.label, color: palette.plantSoft } as const;
  const art = panel ? 236 : tight ? 190 : Math.min(200, height - 52);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Conservatory: ${species.name}, Stage ${growthStep}/${TASKS_PER_PLANT}${
        canChooseNextSeed ? ', Choose your next seed' : ''
      }`}
      onPress={onPress}
      cssInterop={false}
      style={({ pressed }) => [
        {
          height: tight && !panel ? height + 130 : height,
          borderRadius: STUDIO_RADIUS.block,
          overflow: 'hidden',
          padding: 20,
          justifyContent: 'space-between',
          backgroundColor: palette.plant,
          opacity: pressed ? 0.9 : 1,
        },
        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
      ]}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          bottom: stacked ? 96 : 40,
          ...(stacked ? { left: 0, right: 0, alignItems: 'center' } : { right: '5%' }),
        }}
      >
        <GrowingPlant size={art} animateKey={animateKey} />
      </View>
      <View style={{ width: stacked ? '100%' : '46%', gap: 3 }}>
        <Text style={small}>{caption}</Text>
        <Text style={[STUDIO_TYPE.section, { lineHeight: 25, color: palette.plantInk }]}>
          {species.name}
        </Text>
      </View>
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <Text style={[bigNumber(44), { color: palette.plantInk }]}>{growthStep}</Text>
          <Text style={small}>of {TASKS_PER_PLANT}</Text>
        </View>
        <SegmentBar
          total={TASKS_PER_PLANT}
          filled={growthStep}
          color={palette.plantInk}
          gap={panel ? 3 : 4}
        />
      </View>
    </Pressable>
  );
}

/** A finished day's reward: the completed monument with the task plant, or whichever applies. */
export function FinishedArt({
  monument,
  plant,
  size,
}: {
  monument: MonumentMeta | null;
  plant: Pick<FedPlant, 'species' | 'growthStep' | 'cultivarTier'> | null;
  size: number;
}) {
  const { palette } = useWorldTheme();
  const plantSize = Math.round(monument ? size * 0.46 : size);
  return (
    <View style={{ width: size, height: size }}>
      {monument ? (
        <MonumentMedallion
          monument={monument}
          size={size}
          structuralStage={MAX_STRUCTURAL_STAGES}
          embellishmentTier={MAX_EMBELLISHMENT_TIERS}
        />
      ) : null}
      {plant ? (
        <View
          style={{
            ...(monument
              ? { position: 'absolute', left: -plantSize * 0.45, bottom: -plantSize * 0.1 }
              : null),
            borderRadius: plantSize * 0.28,
            borderWidth: 2,
            borderColor: palette.bg,
            overflow: 'hidden',
            backgroundColor: palette.plant,
          }}
        >
          <LowPolyPlantSpecimen
            species={plant.species}
            growthStep={plant.growthStep}
            cultivarTier={plant.cultivarTier}
            size={plantSize - 4}
            instant
            reduceMotion
          />
        </View>
      ) : null}
    </View>
  );
}

export function TaskCheckbox({ todo, onToggle }: { todo: Todo; onToggle: (todo: Todo) => void }) {
  const { palette } = useWorldTheme();
  const checked = !!todo.completed;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      aria-checked={checked}
      accessibilityLabel={`${checked ? 'Reopen' : 'Complete'} ${todo.title}`}
      onPress={() => onToggle(todo)}
      {...(Platform.OS === 'web'
        ? ({
            onKeyDown: (event: KeyboardEvent) => {
              if (event.key === ' ' || event.key === 'Spacebar') {
                event.preventDefault();
                if (!event.repeat) onToggle(todo);
              }
            },
          } as object)
        : {})}
      style={[
        {
          width: STUDIO_LAYOUT.target,
          height: STUDIO_LAYOUT.target,
          flexShrink: 0,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: STUDIO_LAYOUT.target / 2,
        },
        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
      ]}
    >
      <View
        style={{
          width: 26,
          height: 26,
          borderRadius: 13,
          borderWidth: checked ? 0 : 2,
          borderColor: mixHex(palette.ink, palette.bg, 0.48),
          backgroundColor: checked ? palette.cta : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {checked ? <Ionicons name="checkmark" size={17} color={palette.onCta} /> : null}
      </View>
    </Pressable>
  );
}

/** Priority, due and repeat facts in words, only when they differ from the default. */
export function TaskFacts({ todo, todayKey }: { todo: Todo; todayKey: string }) {
  const { palette } = useWorldTheme();
  if (todo.completed) return null;
  const due = dueLabel(todo.due_date, todayKey);
  const overdue = !!due && !!todo.due_date && todo.due_date < todayKey;
  const facts = [
    todo.priority === 'urgent' ? { text: 'Urgent', alert: true } : null,
    todo.priority === 'low' ? { text: 'Chill', alert: false } : null,
    due ? { text: due, alert: overdue } : null,
    todo.recurrence === 'daily' ? { text: 'Daily', alert: false } : null,
  ].filter((fact) => fact !== null);
  if (!facts.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 }}>
      {facts.map(({ text, alert }) => (
        <Text
          key={text}
          style={{
            ...STUDIO_TYPE.label,
            fontWeight: alert ? '600' : '500',
            flexShrink: 1,
            color: alert ? palette.alert : palette.inkSoft,
          }}
        >
          {text}
        </Text>
      ))}
    </View>
  );
}
