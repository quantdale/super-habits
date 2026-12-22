import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Habit, HabitIcon, Todo } from '@/core/db/types';
import { pickOnFillInk, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useRebootData } from '@/reboot/store/useRebootData';
import { MonumentMedallion } from '@/reboot/components/monument3d/MonumentMedallion';
import { LowPolyPlantSpecimen } from '@/reboot/components/botanical/LowPolyPlantSpecimen';
import { MAX_STRUCTURAL_STAGES } from '@/reboot/progression/almanacEngine';
import { TASKS_PER_PLANT } from '@/reboot/progression/taskConservatory';
import { dueLabel } from './dailyChecklist';

const HABIT_ICONS: Record<HabitIcon, keyof typeof Ionicons.glyphMap> = {
  'wb-sunny': 'sunny',
  'water-drop': 'water',
  'menu-book': 'book',
  'self-improvement': 'body',
  'fitness-center': 'barbell',
  bedtime: 'moon',
  'check-circle': 'checkmark-circle',
  favorite: 'heart',
  'local-drink': 'water',
  coffee: 'cafe',
  psychology: 'sparkles',
  spa: 'leaf',
};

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

/** Compact progress beside the work; opens the full monument or conservatory. */
export function GrowthDisclosure({
  kind,
  expanded,
  animateKey,
  onPress,
}: {
  kind: 'habits' | 'tasks';
  expanded?: boolean;
  animateKey?: number;
  onPress: () => void;
}) {
  const { palette } = useWorldTheme();
  const { almanacToday, taskConservatory } = useRebootData();
  const { activeMonument, structuralStage, isCollectedToday } = almanacToday;
  const { activePlant, canChooseNextSeed } = taskConservatory;
  const building = kind === 'habits';
  const name = building ? activeMonument.name : activePlant.species.name;
  const stage = building
    ? isCollectedToday
      ? 'Collected today'
      : `Stage ${structuralStage}/${MAX_STRUCTURAL_STAGES}`
    : `Stage ${activePlant.growthStep}/${TASKS_PER_PLANT}`;
  const hint = !building && canChooseNextSeed ? 'Choose your next seed' : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${building ? 'Monument' : 'Conservatory'}: ${name}, ${stage}${hint ? `, ${hint}` : ''}`}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      onPress={onPress}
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
      <DailyArt kind={kind} size={44} animateKey={animateKey} />
      <View style={{ flexShrink: 1, minWidth: 0 }}>
        <Text style={{ ...STUDIO_TYPE.label, color: palette.ink }}>{hint ?? name}</Text>
        <Text style={{ ...STUDIO_TYPE.label, color: palette.inkSoft }}>{stage}</Text>
      </View>
      <Ionicons
        name={expanded === undefined ? 'chevron-forward' : expanded ? 'chevron-up' : 'chevron-down'}
        size={16}
        color={palette.inkSoft}
      />
    </Pressable>
  );
}

/** Habit icon tile that fills from the bottom as today's target is reached. */
export function HabitTile({ habit, ratio }: { habit: Habit; ratio: number }) {
  const { palette } = useWorldTheme();
  const color = habit.color || palette.green;
  const full = ratio >= 1;
  return (
    <View
      style={{
        width: 40,
        height: 40,
        flexShrink: 0,
        borderRadius: 13,
        borderWidth: 1.5,
        borderBottomWidth: 3,
        borderColor: full ? color : `${color}66`,
        backgroundColor: `${color}1A`,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: `${Math.min(1, ratio) * 100}%`,
          backgroundColor: full ? color : `${color}55`,
        }}
      />
      <Ionicons
        name={full ? 'checkmark' : (HABIT_ICONS[habit.icon] ?? 'sparkles')}
        size={19}
        color={full ? pickOnFillInk(color) : palette.isDark ? palette.ink : color}
      />
    </View>
  );
}

export function TaskCheckbox({ todo, onToggle }: { todo: Todo; onToggle: (todo: Todo) => void }) {
  const { palette } = useWorldTheme();
  const checked = !!todo.completed;
  const color =
    checked || todo.priority === 'low'
      ? palette.green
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
          borderWidth: 2.5,
          borderBottomWidth: checked ? 2.5 : 4,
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
  const daily = todo.recurrence === 'daily';
  if (!due && !urgent && !daily) return null;
  const alert = palette.isDark ? palette.coral : palette.coralDeep;
  const fact = (icon: keyof typeof Ionicons.glyphMap, text: string, color: string) => (
    <View key={text} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Ionicons name={icon} size={13} color={color} />
      <Text style={{ ...STUDIO_TYPE.label, color }}>{text}</Text>
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 }}>
      {urgent ? fact('flame', 'Urgent', alert) : null}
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
