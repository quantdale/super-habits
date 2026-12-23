import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Todo } from '@/core/db/types';
import { pickOnFillInk, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useRebootData } from '@/reboot/store/useRebootData';
import { MonumentMedallion } from '@/reboot/components/monument3d/MonumentMedallion';
import { LowPolyPlantSpecimen } from '@/reboot/components/botanical/LowPolyPlantSpecimen';
import { MAX_EMBELLISHMENT_TIERS, MAX_STRUCTURAL_STAGES } from '@/reboot/progression/almanacEngine';
import type { MonumentMeta } from '@/reboot/progression/almanacCatalog';
import { TASKS_PER_PLANT, type FedPlant } from '@/reboot/progression/taskConservatory';
import { dueLabel } from './dailyChecklist';

/** Today's monument or the growing task plant, drawn from real progress. */
export function DailyArt({
  kind,
  size,
  animateKey,
}: {
  kind: 'habits' | 'tasks';
  size: number;
  animateKey?: number;
}) {
  const { almanacToday, taskConservatory } = useRebootData();
  const { palette } = useWorldTheme();
  const { reduceMotion } = useRebootFX();
  const { activePlant } = taskConservatory;
  if (kind === 'habits') {
    return (
      <MonumentMedallion
        monument={almanacToday.activeMonument}
        size={size}
        structuralStage={almanacToday.structuralStage}
        embellishmentTier={almanacToday.embellishmentTier}
      />
    );
  }
  // Small plants sit on a tile that matches the monument medallion.
  return (
    <View
      style={
        size < 100
          ? { borderRadius: size * 0.28, overflow: 'hidden', backgroundColor: palette.greenSoft }
          : null
      }
    >
      <LowPolyPlantSpecimen
        species={activePlant.species}
        growthStep={activePlant.growthStep}
        cultivarTier={activePlant.cultivarTier}
        size={size}
        animateKey={animateKey}
        instant={animateKey === undefined}
        reduceMotion={reduceMotion}
      />
    </View>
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
            borderColor: palette.surface,
            overflow: 'hidden',
            backgroundColor: palette.isDark ? '#1D3B33' : '#DDF1E4',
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

/** Compact plant progress beside the task list; opens the full Conservatory. */
export function GrowthDisclosure({
  animateKey,
  onPress,
}: {
  animateKey?: number;
  onPress: () => void;
}) {
  const { palette } = useWorldTheme();
  const { activePlant, canChooseNextSeed } = useRebootData().taskConservatory;
  const name = activePlant.species.name;
  const stage = `Stage ${activePlant.growthStep}/${TASKS_PER_PLANT}`;
  const hint = canChooseNextSeed ? 'Choose your next seed' : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Conservatory: ${name}, ${stage}${hint ? `, ${hint}` : ''}`}
      onPress={onPress}
      cssInterop={false}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        flexShrink: 1,
        minWidth: 0,
        minHeight: 52,
        gap: 8,
        paddingLeft: 6,
        paddingRight: 10,
        paddingVertical: 3,
        borderRadius: 18,
        borderWidth: 1.5,
        borderColor: palette.border,
        backgroundColor: pressed ? palette.surfaceSubtle : palette.surface,
      })}
    >
      <DailyArt kind="tasks" size={44} animateKey={animateKey} />
      <View style={{ flexShrink: 1, minWidth: 0 }}>
        <Text style={{ ...STUDIO_TYPE.label, color: palette.ink }}>{hint ?? name}</Text>
        <Text style={{ ...STUDIO_TYPE.label, color: palette.inkSoft }}>{stage}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={palette.inkSoft} />
    </Pressable>
  );
}

export function TaskCheckbox({ todo, onToggle }: { todo: Todo; onToggle: (todo: Todo) => void }) {
  const { palette } = useWorldTheme();
  const checked = !!todo.completed;
  const low = !checked && todo.priority === 'low';
  const color = checked
    ? palette.green
    : low
      ? palette.inkSoft
      : todo.priority === 'urgent'
        ? palette.coral
        : palette.blue;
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
      style={{
        width: 44,
        height: 44,
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: 10,
          borderWidth: low ? 1.5 : 2.5,
          borderBottomWidth: checked ? 2.5 : low ? 3 : 4,
          borderColor: color,
          backgroundColor: checked ? color : palette.surface,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {checked ? <Ionicons name="checkmark" size={17} color={pickOnFillInk(color)} /> : null}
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
  const urgent = todo.priority === 'urgent';
  const low = todo.priority === 'low';
  const daily = todo.recurrence === 'daily';
  if (!due && !urgent && !low && !daily) return null;
  const alert = palette.isDark ? palette.coral : palette.coralDeep;
  const fact = (icon: keyof typeof Ionicons.glyphMap, text: string, color: string) => (
    <View key={text} style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: 4 }}>
      <Ionicons name={icon} size={13} color={color} />
      <Text style={{ ...STUDIO_TYPE.label, flexShrink: 1, color }}>{text}</Text>
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 }}>
      {urgent ? fact('flame', 'Urgent', alert) : null}
      {low ? fact('leaf-outline', 'Chill', palette.inkSoft) : null}
      {due
        ? fact(
            overdue ? 'alert-circle-outline' : 'calendar-outline',
            due,
            overdue ? alert : palette.inkSoft,
          )
        : null}
      {daily ? fact('repeat', 'Daily', palette.inkSoft) : null}
    </View>
  );
}
